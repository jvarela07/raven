import { eq, lt } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { adminSessions } from '../schema/index.js';
import type { AdminSessionRepository, CreateAdminSessionInput } from '../../../domain/repositories/index.js';
import type { AdminSession } from '../../../domain/entities/index.js';
import type { AdminSessionId, AdminUserId } from '../../../shared/types/index.js';
import { createAdminSessionId, createAdminUserId } from '../../../shared/types/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type AdminSessionRow = typeof adminSessions.$inferSelect;

export class PostgresAdminSessionRepository implements AdminSessionRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresAdminSessionRepository' });
  }

  async findByTokenHash(tokenHash: string, tx?: DbClient): Promise<AdminSession | null> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(adminSessions)
      .where(eq(adminSessions.tokenHash, tokenHash));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async create(input: CreateAdminSessionInput, tx?: DbClient): Promise<AdminSession> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(adminSessions)
      .values({
        id,
        adminUserId: input.adminUserId as string,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        createdAt: now,
        lastAccessedAt: now,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      })
      .returning();

    this.logger.debug('Created admin session', { id, userId: input.adminUserId });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async updateLastAccessed(id: AdminSessionId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client
      .update(adminSessions)
      .set({ lastAccessedAt: new Date() })
      .where(eq(adminSessions.id, id));
  }

  async delete(id: AdminSessionId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(adminSessions).where(eq(adminSessions.id, id));
    this.logger.debug('Deleted admin session', { id });
  }

  async deleteByUserId(userId: AdminUserId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(adminSessions).where(eq(adminSessions.adminUserId, userId as string));
    this.logger.debug('Deleted all sessions for user', { userId });
  }

  async deleteExpired(tx?: DbClient): Promise<number> {
    const client = tx ?? this.db;
    const deleted = await client
      .delete(adminSessions)
      .where(lt(adminSessions.expiresAt, new Date()))
      .returning({ id: adminSessions.id });

    const count = deleted.length;
    if (count > 0) {
      this.logger.info('Purged expired admin sessions', { count });
    }
    return count;
  }

  private toDomain(row: AdminSessionRow): AdminSession {
    return {
      id: createAdminSessionId(row.id),
      adminUserId: createAdminUserId(row.adminUserId),
      tokenHash: row.tokenHash,
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      lastAccessedAt: row.lastAccessedAt,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
    };
  }
}
