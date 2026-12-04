import { eq, and, gte, lte, lt, or, ilike, desc, count, inArray, notInArray } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { ingestedEmails, ruleDispatchLogs } from '../schema/index.js';
import type {
  IngestedEmailRepository,
  EmailSearchCriteria,
} from '../../../domain/repositories/index.js';
import type {
  IngestedEmail,
  CreateIngestedEmailInput,
} from '../../../domain/entities/index.js';
import type { IngestedEmailId, ChildEmailId, ImapAccountId } from '../../../shared/types/index.js';
import {
  createIngestedEmailId,
  createImapAccountId,
  createChildEmailId,
} from '../../../shared/types/index.js';
import { DuplicateEmailError } from '../../../shared/errors/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';
import type { SQL } from 'drizzle-orm';

type IngestedEmailRow = typeof ingestedEmails.$inferSelect;

export class PostgresIngestedEmailRepository implements IngestedEmailRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresIngestedEmailRepository' });
  }

  async findById(id: IngestedEmailId, tx?: DbClient): Promise<IngestedEmail | null> {
    const client = tx ?? this.db;
    const rows = await client.select().from(ingestedEmails).where(eq(ingestedEmails.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByMessageId(messageId: string, tx?: DbClient): Promise<IngestedEmail | null> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(ingestedEmails)
      .where(eq(ingestedEmails.messageId, messageId));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async search(criteria: EmailSearchCriteria, tx?: DbClient): Promise<ReadonlyArray<IngestedEmail>> {
    const client = tx ?? this.db;
    const conditions: SQL[] = [];

    if (criteria.childEmailId) {
      conditions.push(eq(ingestedEmails.childEmailId, criteria.childEmailId));
    }
    if (criteria.childEmailIds && criteria.childEmailIds.length > 0) {
      conditions.push(inArray(ingestedEmails.childEmailId, [...criteria.childEmailIds] as string[]));
    }
    if (criteria.imapAccountId) {
      conditions.push(eq(ingestedEmails.imapAccountId, criteria.imapAccountId));
    }
    if (criteria.dateFrom) {
      conditions.push(gte(ingestedEmails.dateReceived, criteria.dateFrom));
    }
    if (criteria.dateTo) {
      conditions.push(lte(ingestedEmails.dateReceived, criteria.dateTo));
    }
    if (criteria.keyword) {
      const pattern = `%${criteria.keyword}%`;
      const keywordCondition = or(
        ilike(ingestedEmails.subject, pattern),
        ilike(ingestedEmails.bodyText, pattern),
      );
      if (keywordCondition) {
        conditions.push(keywordCondition);
      }
    }

    let query = client.select().from(ingestedEmails).$dynamic();
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    query = query.orderBy(desc(ingestedEmails.dateReceived));
    if (criteria.limit) {
      query = query.limit(criteria.limit);
    }
    if (criteria.offset) {
      query = query.offset(criteria.offset);
    }

    const rows = await query;
    return rows.map((row) => this.toDomain(row));
  }

  async create(input: CreateIngestedEmailInput, tx?: DbClient): Promise<IngestedEmail> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    try {
      const [row] = await client
        .insert(ingestedEmails)
        .values({
          id,
          imapAccountId: input.imapAccountId,
          childEmailId: input.childEmailId,
          messageId: input.messageId,
          subject: input.subject,
          sender: input.sender,
          recipients: input.recipients as string[],
          dateReceived: input.dateReceived,
          bodyText: input.bodyText,
          bodyHtml: input.bodyHtml,
          attachmentsRef: input.attachmentsRef as string[],
          headers: input.headers as Record<string, string>,
          rawSource: input.rawSource,
          ingestedAt: now,
        })
        .returning();

      this.logger.debug('Created ingested email', { id, messageId: input.messageId });
      if (!row) throw new Error('Unexpected: INSERT did not return a row');
      return this.toDomain(row);
    } catch (error: unknown) {
      const cause = error instanceof Error ? error.cause : undefined;
      const dbError = cause ?? error;

      if (
        typeof dbError === 'object' &&
        dbError !== null &&
        'code' in dbError &&
        dbError.code === '23505' &&
        'constraint_name' in dbError &&
        dbError.constraint_name === 'ingested_emails_message_id_idx'
      ) {
        throw new DuplicateEmailError(input.messageId);
      }

      throw error;
    }
  }

  async markDeletedFromImap(id: IngestedEmailId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client
      .update(ingestedEmails)
      .set({ deletedFromImapAt: new Date() })
      .where(eq(ingestedEmails.id, id));
    this.logger.debug('Marked email as deleted from IMAP', { id });
  }

  async delete(id: IngestedEmailId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(ingestedEmails).where(eq(ingestedEmails.id, id));
    this.logger.debug('Deleted ingested email', { id });
  }

  async countByChildEmail(childEmailId: ChildEmailId, tx?: DbClient): Promise<number> {
    const client = tx ?? this.db;
    const [result] = await client
      .select({ value: count() })
      .from(ingestedEmails)
      .where(eq(ingestedEmails.childEmailId, childEmailId));
    return result?.value ?? 0;
  }

  async deleteExpiredEmails(olderThan: Date, imapAccountId?: ImapAccountId, tx?: DbClient): Promise<number> {
    const client = tx ?? this.db;

    const retryingEmailIds = client
      .select({ id: ruleDispatchLogs.ingestedEmailId })
      .from(ruleDispatchLogs)
      .where(eq(ruleDispatchLogs.status, 'RETRYING'));

    const conditions: SQL[] = [
      lt(ingestedEmails.ingestedAt, olderThan),
      notInArray(ingestedEmails.id, retryingEmailIds),
    ];

    if (imapAccountId) {
      conditions.push(eq(ingestedEmails.imapAccountId, imapAccountId));
    }

    const result = await client
      .delete(ingestedEmails)
      .where(and(...conditions))
      .returning({ id: ingestedEmails.id });

    const deletedCount = result.length;
    this.logger.debug('Deleted expired emails', { deletedCount, olderThan, imapAccountId });
    return deletedCount;
  }

  private toDomain(row: IngestedEmailRow): IngestedEmail {
    return {
      id: createIngestedEmailId(row.id),
      imapAccountId: createImapAccountId(row.imapAccountId),
      childEmailId: createChildEmailId(row.childEmailId),
      messageId: row.messageId,
      subject: row.subject,
      sender: row.sender,
      recipients: row.recipients as ReadonlyArray<string>,
      dateReceived: row.dateReceived,
      bodyText: row.bodyText,
      bodyHtml: row.bodyHtml,
      attachmentsRef: row.attachmentsRef as ReadonlyArray<string>,
      headers: row.headers as Readonly<Record<string, string>>,
      rawSource: row.rawSource,
      ingestedAt: row.ingestedAt,
      deletedFromImapAt: row.deletedFromImapAt,
    };
  }
}
