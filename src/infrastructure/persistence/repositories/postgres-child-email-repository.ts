import { eq } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { childEmails } from '../schema/index.js';
import type { ChildEmailRepository } from '../../../domain/repositories/index.js';
import type { ChildEmail, CreateChildEmailInput } from '../../../domain/entities/index.js';
import { EmailAddress } from '../../../domain/value-objects/index.js';
import type { ImapAccountId, ChildEmailId } from '../../../shared/types/index.js';
import { createChildEmailId, createImapAccountId } from '../../../shared/types/index.js';
import { ChildEmailNotFoundError } from '../../../shared/errors/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type ChildEmailRow = typeof childEmails.$inferSelect;

export class PostgresChildEmailRepository implements ChildEmailRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresChildEmailRepository' });
  }

  async findById(id: ChildEmailId, tx?: DbClient): Promise<ChildEmail | null> {
    const client = tx ?? this.db;
    const rows = await client.select().from(childEmails).where(eq(childEmails.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findAll(tx?: DbClient): Promise<ReadonlyArray<ChildEmail>> {
    const client = tx ?? this.db;
    const rows = await client.select().from(childEmails);
    return rows.map((row) => this.toDomain(row));
  }

  async findByAddress(address: EmailAddress, tx?: DbClient): Promise<ChildEmail | null> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(childEmails)
      .where(eq(childEmails.address, address.value));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByImapAccount(
    imapAccountId: ImapAccountId,
    tx?: DbClient,
  ): Promise<ReadonlyArray<ChildEmail>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(childEmails)
      .where(eq(childEmails.imapAccountId, imapAccountId));
    return rows.map((row) => this.toDomain(row));
  }

  async findOrCreateByAddress(
    address: EmailAddress,
    imapAccountId: ImapAccountId,
    tx?: DbClient,
  ): Promise<ChildEmail> {
    const client = tx ?? this.db;
    const existing = await client
      .select()
      .from(childEmails)
      .where(eq(childEmails.address, address.value))
      .limit(1);

    if (existing[0]) {
      return this.toDomain(existing[0]);
    }

    const id = uuidv7();
    const now = new Date();
    const [row] = await client
      .insert(childEmails)
      .values({
        id,
        address: address.value,
        imapAccountId,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.logger.debug('Created child email', { id, address: address.value });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async create(input: CreateChildEmailInput, tx?: DbClient): Promise<ChildEmail> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(childEmails)
      .values({
        id,
        address: input.address.value,
        displayName: input.displayName ?? null,
        notes: input.notes ?? null,
        imapAccountId: input.imapAccountId,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.logger.debug('Created child email', { id, address: input.address.value });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async update(
    id: ChildEmailId,
    input: Partial<Pick<ChildEmail, 'displayName' | 'notes' | 'isActive'>>,
    tx?: DbClient,
  ): Promise<ChildEmail> {
    const client = tx ?? this.db;
    const updates: Partial<typeof childEmails.$inferInsert> = { updatedAt: new Date() };

    if (input.displayName !== undefined) updates.displayName = input.displayName;
    if (input.notes !== undefined) updates.notes = input.notes;
    if (input.isActive !== undefined) updates.isActive = input.isActive;

    const [row] = await client
      .update(childEmails)
      .set(updates)
      .where(eq(childEmails.id, id))
      .returning();

    if (!row) throw new ChildEmailNotFoundError(id);
    this.logger.debug('Updated child email', { id });
    return this.toDomain(row);
  }

  async delete(id: ChildEmailId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(childEmails).where(eq(childEmails.id, id));
    this.logger.debug('Deleted child email', { id });
  }

  private toDomain(row: ChildEmailRow): ChildEmail {
    return {
      id: createChildEmailId(row.id),
      address: EmailAddress.create(row.address),
      displayName: row.displayName,
      notes: row.notes,
      imapAccountId: createImapAccountId(row.imapAccountId),
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
