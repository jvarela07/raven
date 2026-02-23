import { eq } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { imapAccounts } from '../schema/index.js';
import type {
  ImapAccountRepository,
} from '../../../domain/repositories/index.js';
import type {
  ImapAccount,
  CreateImapAccountInput,
  UpdateImapAccountInput,
  ImapAccountHealth,
} from '../../../domain/entities/index.js';
import type { ImapConnectionConfig } from '../../../domain/value-objects/index.js';
import { createImapAccountId } from '../../../shared/types/index.js';
import { ImapAccountNotFoundError } from '../../../shared/errors/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type ImapAccountRow = typeof imapAccounts.$inferSelect;

export class PostgresImapAccountRepository implements ImapAccountRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresImapAccountRepository' });
  }

  async findById(id: string, tx?: DbClient): Promise<ImapAccount | null> {
    const client = tx ?? this.db;
    const rows = await client.select().from(imapAccounts).where(eq(imapAccounts.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findAll(tx?: DbClient): Promise<ReadonlyArray<ImapAccount>> {
    const client = tx ?? this.db;
    const rows = await client.select().from(imapAccounts);
    return rows.map((row) => this.toDomain(row));
  }

  async findAllActive(tx?: DbClient): Promise<ReadonlyArray<ImapAccount>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(imapAccounts)
      .where(eq(imapAccounts.isActive, true));
    return rows.map((row) => this.toDomain(row));
  }

  async create(input: CreateImapAccountInput, tx?: DbClient): Promise<ImapAccount> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(imapAccounts)
      .values({
        id,
        name: input.name,
        host: input.connectionConfig.host,
        port: input.connectionConfig.port,
        tls: input.connectionConfig.tls,
        username: input.connectionConfig.username,
        encryptedPassword: input.connectionConfig.encryptedPassword,
        pollingStrategy: input.connectionConfig.pollingStrategy,
        pollingIntervalMs: input.connectionConfig.pollingIntervalMs,
        fetchStrategy: input.connectionConfig.fetchStrategy,
        retentionTtlDays: input.retentionTtlDays ?? null,
        connectionState: 'DISCONNECTED',
        consecutiveErrors: 0,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.logger.debug('Created IMAP account', { id, name: input.name });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async update(id: string, input: UpdateImapAccountInput, tx?: DbClient): Promise<ImapAccount> {
    const client = tx ?? this.db;
    const updates: Partial<typeof imapAccounts.$inferInsert> = { updatedAt: new Date() };

    if (input.name !== undefined) updates.name = input.name;
    if (input.retentionTtlDays !== undefined) updates.retentionTtlDays = input.retentionTtlDays;
    if (input.isActive !== undefined) updates.isActive = input.isActive;
    if (input.connectionConfig) {
      const cc = input.connectionConfig;
      if (cc.host !== undefined) updates.host = cc.host;
      if (cc.port !== undefined) updates.port = cc.port;
      if (cc.tls !== undefined) updates.tls = cc.tls;
      if (cc.username !== undefined) updates.username = cc.username;
      if (cc.encryptedPassword !== undefined) updates.encryptedPassword = cc.encryptedPassword;
      if (cc.pollingStrategy !== undefined) updates.pollingStrategy = cc.pollingStrategy;
      if (cc.pollingIntervalMs !== undefined) updates.pollingIntervalMs = cc.pollingIntervalMs;
      if (cc.fetchStrategy !== undefined) updates.fetchStrategy = cc.fetchStrategy;
    }

    const [row] = await client
      .update(imapAccounts)
      .set(updates)
      .where(eq(imapAccounts.id, id))
      .returning();

    if (!row) throw new ImapAccountNotFoundError(id);
    this.logger.debug('Updated IMAP account', { id });
    return this.toDomain(row);
  }

  async updateHealth(id: string, health: ImapAccountHealth, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    const result = await client
      .update(imapAccounts)
      .set({
        connectionState: health.connectionState,
        lastSuccessfulPoll: health.lastSuccessfulPoll,
        consecutiveErrors: health.consecutiveErrors,
        lastError: health.lastError,
        updatedAt: new Date(),
      })
      .where(eq(imapAccounts.id, id))
      .returning({ id: imapAccounts.id });

    if (result.length === 0) throw new ImapAccountNotFoundError(id);
    this.logger.debug('Updated IMAP account health', { id, state: health.connectionState });
  }

  async delete(id: string, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(imapAccounts).where(eq(imapAccounts.id, id));
    this.logger.debug('Deleted IMAP account', { id });
  }

  private toDomain(row: ImapAccountRow): ImapAccount {
    const connectionConfig: ImapConnectionConfig = {
      host: row.host,
      port: row.port,
      tls: row.tls,
      username: row.username,
      encryptedPassword: row.encryptedPassword,
      pollingStrategy: row.pollingStrategy,
      pollingIntervalMs: row.pollingIntervalMs,
      fetchStrategy: row.fetchStrategy,
    };

    const health: ImapAccountHealth = {
      connectionState: row.connectionState,
      lastSuccessfulPoll: row.lastSuccessfulPoll,
      consecutiveErrors: row.consecutiveErrors,
      lastError: row.lastError,
    };

    return {
      id: createImapAccountId(row.id),
      name: row.name,
      connectionConfig,
      health,
      retentionTtlDays: row.retentionTtlDays,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
