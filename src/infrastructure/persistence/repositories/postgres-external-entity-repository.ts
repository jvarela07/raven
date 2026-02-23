import { eq, and } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { externalEntities, categoryEntityAccess } from '../schema/index.js';
import type { ExternalEntityRepository } from '../../../domain/repositories/index.js';
import type {
  ExternalEntity,
  CreateExternalEntityInput,
  UpdateExternalEntityInput,
  CategoryEntityAccess,
} from '../../../domain/entities/index.js';
import type { AccessStatus } from '../../../domain/value-objects/index.js';
import type { ExternalEntityId, CategoryId } from '../../../shared/types/index.js';
import {
  createExternalEntityId,
  createCategoryId,
} from '../../../shared/types/index.js';
import { ExternalEntityNotFoundError } from '../../../shared/errors/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type ExternalEntityRow = typeof externalEntities.$inferSelect;
type CategoryEntityAccessRow = typeof categoryEntityAccess.$inferSelect;

export class PostgresExternalEntityRepository implements ExternalEntityRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresExternalEntityRepository' });
  }

  async findById(id: ExternalEntityId, tx?: DbClient): Promise<ExternalEntity | null> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(externalEntities)
      .where(eq(externalEntities.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByApiKeyHash(apiKeyHash: string, tx?: DbClient): Promise<ExternalEntity | null> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(externalEntities)
      .where(eq(externalEntities.apiKeyHash, apiKeyHash));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findAll(tx?: DbClient): Promise<ReadonlyArray<ExternalEntity>> {
    const client = tx ?? this.db;
    const rows = await client.select().from(externalEntities);
    return rows.map((row) => this.toDomain(row));
  }

  async create(
    input: CreateExternalEntityInput & { apiKeyHash: string },
    tx?: DbClient,
  ): Promise<ExternalEntity> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(externalEntities)
      .values({
        id,
        name: input.name,
        apiKeyHash: input.apiKeyHash,
        webhookUrl: input.webhookUrl ?? null,
        contactInfo: input.contactInfo ?? null,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.logger.debug('Created external entity', { id, name: input.name });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async update(
    id: ExternalEntityId,
    input: UpdateExternalEntityInput,
    tx?: DbClient,
  ): Promise<ExternalEntity> {
    const client = tx ?? this.db;
    const updates: Partial<typeof externalEntities.$inferInsert> = { updatedAt: new Date() };

    if (input.name !== undefined) updates.name = input.name;
    if (input.webhookUrl !== undefined) updates.webhookUrl = input.webhookUrl;
    if (input.contactInfo !== undefined) updates.contactInfo = input.contactInfo;
    if (input.isActive !== undefined) updates.isActive = input.isActive;

    const [row] = await client
      .update(externalEntities)
      .set(updates)
      .where(eq(externalEntities.id, id))
      .returning();

    if (!row) throw new ExternalEntityNotFoundError(id);
    this.logger.debug('Updated external entity', { id });
    return this.toDomain(row);
  }

  async delete(id: ExternalEntityId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(externalEntities).where(eq(externalEntities.id, id));
    this.logger.debug('Deleted external entity', { id });
  }

  async setCategoryAccess(
    entityId: ExternalEntityId,
    categoryId: CategoryId,
    status: AccessStatus,
    updatedBy: string,
    tx?: DbClient,
  ): Promise<CategoryEntityAccess> {
    const client = tx ?? this.db;
    const now = new Date();

    const [row] = await client
      .insert(categoryEntityAccess)
      .values({
        categoryId: categoryId as string,
        externalEntityId: entityId as string,
        status,
        updatedAt: now,
        updatedBy,
      })
      .onConflictDoUpdate({
        target: [categoryEntityAccess.categoryId, categoryEntityAccess.externalEntityId],
        set: { status, updatedAt: now, updatedBy },
      })
      .returning();

    this.logger.debug('Set category access', { entityId, categoryId, status });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toAccessDomain(row);
  }

  async getCategoryAccess(
    entityId: ExternalEntityId,
    tx?: DbClient,
  ): Promise<ReadonlyArray<CategoryEntityAccess>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(categoryEntityAccess)
      .where(eq(categoryEntityAccess.externalEntityId, entityId));
    return rows.map((r) => this.toAccessDomain(r));
  }

  async getReleasedCategoryIds(
    entityId: ExternalEntityId,
    tx?: DbClient,
  ): Promise<ReadonlyArray<CategoryId>> {
    const client = tx ?? this.db;
    const rows = await client
      .select({ categoryId: categoryEntityAccess.categoryId })
      .from(categoryEntityAccess)
      .where(
        and(
          eq(categoryEntityAccess.externalEntityId, entityId),
          eq(categoryEntityAccess.status, 'RELEASED'),
        ),
      );

    return rows.map((r) => createCategoryId(r.categoryId));
  }

  private toDomain(row: ExternalEntityRow): ExternalEntity {
    return {
      id: createExternalEntityId(row.id),
      name: row.name,
      apiKeyHash: row.apiKeyHash,
      webhookUrl: row.webhookUrl,
      contactInfo: row.contactInfo,
      isActive: row.isActive,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  private toAccessDomain(row: CategoryEntityAccessRow): CategoryEntityAccess {
    return {
      categoryId: createCategoryId(row.categoryId),
      externalEntityId: createExternalEntityId(row.externalEntityId),
      status: row.status,
      updatedAt: row.updatedAt,
      updatedBy: row.updatedBy,
    };
  }
}
