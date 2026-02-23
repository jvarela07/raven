import { eq, and, inArray } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { categories, childEmailCategories } from '../schema/index.js';
import type { CategoryRepository } from '../../../domain/repositories/index.js';
import type {
  Category,
  CreateCategoryInput,
  UpdateCategoryInput,
} from '../../../domain/entities/index.js';
import type { CategoryId, ChildEmailId } from '../../../shared/types/index.js';
import { createCategoryId, createChildEmailId } from '../../../shared/types/index.js';
import { CategoryNotFoundError } from '../../../shared/errors/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type CategoryRow = typeof categories.$inferSelect;

export class PostgresCategoryRepository implements CategoryRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresCategoryRepository' });
  }

  async findById(id: CategoryId, tx?: DbClient): Promise<Category | null> {
    const client = tx ?? this.db;
    const rows = await client.select().from(categories).where(eq(categories.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findAll(tx?: DbClient): Promise<ReadonlyArray<Category>> {
    const client = tx ?? this.db;
    const rows = await client.select().from(categories);
    return rows.map((row) => this.toDomain(row));
  }

  async findByChildEmail(
    childEmailId: ChildEmailId,
    tx?: DbClient,
  ): Promise<ReadonlyArray<Category>> {
    const client = tx ?? this.db;
    const rows = await client
      .select({ category: categories })
      .from(categories)
      .innerJoin(childEmailCategories, eq(categories.id, childEmailCategories.categoryId))
      .where(eq(childEmailCategories.childEmailId, childEmailId));

    return rows.map((r) => this.toDomain(r.category));
  }

  async create(input: CreateCategoryInput, tx?: DbClient): Promise<Category> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(categories)
      .values({
        id,
        name: input.name,
        description: input.description ?? null,
        metadata: input.metadata ?? {},
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.logger.debug('Created category', { id, name: input.name });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async update(id: CategoryId, input: UpdateCategoryInput, tx?: DbClient): Promise<Category> {
    const client = tx ?? this.db;
    const updates: Partial<typeof categories.$inferInsert> = { updatedAt: new Date() };

    if (input.name !== undefined) updates.name = input.name;
    if (input.description !== undefined) updates.description = input.description;
    if (input.metadata !== undefined) updates.metadata = input.metadata;

    const [row] = await client
      .update(categories)
      .set(updates)
      .where(eq(categories.id, id))
      .returning();

    if (!row) throw new CategoryNotFoundError(id);
    this.logger.debug('Updated category', { id });
    return this.toDomain(row);
  }

  async delete(id: CategoryId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(categories).where(eq(categories.id, id));
    this.logger.debug('Deleted category', { id });
  }

  async addChildEmails(
    categoryId: CategoryId,
    childEmailIds: ReadonlyArray<ChildEmailId>,
    tx?: DbClient,
  ): Promise<void> {
    const client = tx ?? this.db;
    if (childEmailIds.length === 0) return;

    const values = childEmailIds.map((childEmailId) => ({
      categoryId: categoryId as string,
      childEmailId: childEmailId as string,
    }));

    await client
      .insert(childEmailCategories)
      .values(values)
      .onConflictDoNothing();

    this.logger.debug('Added child emails to category', {
      categoryId,
      count: childEmailIds.length,
    });
  }

  async removeChildEmails(
    categoryId: CategoryId,
    childEmailIds: ReadonlyArray<ChildEmailId>,
    tx?: DbClient,
  ): Promise<void> {
    const client = tx ?? this.db;
    if (childEmailIds.length === 0) return;

    await client
      .delete(childEmailCategories)
      .where(
        and(
          eq(childEmailCategories.categoryId, categoryId),
          inArray(childEmailCategories.childEmailId, [...childEmailIds] as string[]),
        ),
      );

    this.logger.debug('Removed child emails from category', {
      categoryId,
      count: childEmailIds.length,
    });
  }

  async getChildEmailIds(
    categoryId: CategoryId,
    tx?: DbClient,
  ): Promise<ReadonlyArray<ChildEmailId>> {
    const client = tx ?? this.db;
    const rows = await client
      .select({ childEmailId: childEmailCategories.childEmailId })
      .from(childEmailCategories)
      .where(eq(childEmailCategories.categoryId, categoryId));

    return rows.map((r) => createChildEmailId(r.childEmailId));
  }

  private toDomain(row: CategoryRow): Category {
    return {
      id: createCategoryId(row.id),
      name: row.name,
      description: row.description,
      metadata: row.metadata as Readonly<Record<string, unknown>>,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
