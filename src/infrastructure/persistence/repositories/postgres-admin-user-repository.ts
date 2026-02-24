import { eq, count as drizzleCount } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { adminUsers } from '../schema/index.js';
import type { AdminUserRepository } from '../../../domain/repositories/index.js';
import type { AdminUser, CreateAdminUserInput, UpdateAdminUserInput } from '../../../domain/entities/index.js';
import type { AdminUserId } from '../../../shared/types/index.js';
import { createAdminUserId } from '../../../shared/types/index.js';
import { AdminUserNotFoundError } from '../../../shared/errors/index.js';
import type { AdminRole } from '../../../domain/value-objects/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type AdminUserRow = typeof adminUsers.$inferSelect;

export class PostgresAdminUserRepository implements AdminUserRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresAdminUserRepository' });
  }

  async findById(id: AdminUserId, tx?: DbClient): Promise<AdminUser | null> {
    const client = tx ?? this.db;
    const rows = await client.select().from(adminUsers).where(eq(adminUsers.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByUsername(username: string, tx?: DbClient): Promise<AdminUser | null> {
    const client = tx ?? this.db;
    const rows = await client.select().from(adminUsers).where(eq(adminUsers.username, username));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findAll(tx?: DbClient): Promise<ReadonlyArray<AdminUser>> {
    const client = tx ?? this.db;
    const rows = await client.select().from(adminUsers);
    return rows.map((row) => this.toDomain(row));
  }

  async create(
    input: CreateAdminUserInput & { passwordHash: string },
    tx?: DbClient,
  ): Promise<AdminUser> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(adminUsers)
      .values({
        id,
        username: input.username,
        passwordHash: input.passwordHash,
        role: input.role,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.logger.debug('Created admin user', { id, username: input.username });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async update(
    id: AdminUserId,
    input: UpdateAdminUserInput,
    tx?: DbClient,
  ): Promise<AdminUser> {
    const client = tx ?? this.db;
    const updates: Partial<typeof adminUsers.$inferInsert> = { updatedAt: new Date() };

    if (input.username !== undefined) updates.username = input.username;
    if (input.role !== undefined) updates.role = input.role;
    if (input.isActive !== undefined) updates.isActive = input.isActive;

    const [row] = await client
      .update(adminUsers)
      .set(updates)
      .where(eq(adminUsers.id, id))
      .returning();

    if (!row) throw new AdminUserNotFoundError(id);
    this.logger.debug('Updated admin user', { id });
    return this.toDomain(row);
  }

  async updatePassword(id: AdminUserId, passwordHash: string, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    const result = await client
      .update(adminUsers)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(adminUsers.id, id))
      .returning({ id: adminUsers.id });

    if (result.length === 0) throw new AdminUserNotFoundError(id);
    this.logger.debug('Updated admin user password', { id });
  }

  async updateLastLogin(id: AdminUserId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client
      .update(adminUsers)
      .set({ lastLoginAt: new Date() })
      .where(eq(adminUsers.id, id));
  }

  async delete(id: AdminUserId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(adminUsers).where(eq(adminUsers.id, id));
    this.logger.debug('Deleted admin user', { id });
  }

  async count(tx?: DbClient): Promise<number> {
    const client = tx ?? this.db;
    const [result] = await client.select({ value: drizzleCount() }).from(adminUsers);
    return result?.value ?? 0;
  }

  private toDomain(row: AdminUserRow): AdminUser {
    return {
      id: createAdminUserId(row.id),
      username: row.username,
      passwordHash: row.passwordHash,
      role: row.role as AdminRole,
      isActive: row.isActive,
      lastLoginAt: row.lastLoginAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
