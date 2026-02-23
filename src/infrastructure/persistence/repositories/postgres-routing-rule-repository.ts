import { eq, asc } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { routingRules } from '../schema/index.js';
import type { RoutingRuleRepository } from '../../../domain/repositories/index.js';
import type {
  RoutingRule,
  CreateRoutingRuleInput,
  UpdateRoutingRuleInput,
} from '../../../domain/entities/index.js';
import type { RoutingRuleId } from '../../../shared/types/index.js';
import {
  createRoutingRuleId,
  createImapAccountId,
  createCategoryId,
} from '../../../shared/types/index.js';
import { RoutingRuleNotFoundError } from '../../../shared/errors/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type RoutingRuleRow = typeof routingRules.$inferSelect;

export class PostgresRoutingRuleRepository implements RoutingRuleRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresRoutingRuleRepository' });
  }

  async findById(id: RoutingRuleId, tx?: DbClient): Promise<RoutingRule | null> {
    const client = tx ?? this.db;
    const rows = await client.select().from(routingRules).where(eq(routingRules.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findAllActive(tx?: DbClient): Promise<ReadonlyArray<RoutingRule>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(routingRules)
      .where(eq(routingRules.isActive, true))
      .orderBy(asc(routingRules.priority));
    return rows.map((row) => this.toDomain(row));
  }

  async findAll(tx?: DbClient): Promise<ReadonlyArray<RoutingRule>> {
    const client = tx ?? this.db;
    const rows = await client.select().from(routingRules).orderBy(asc(routingRules.priority));
    return rows.map((row) => this.toDomain(row));
  }

  async create(input: CreateRoutingRuleInput, tx?: DbClient): Promise<RoutingRule> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(routingRules)
      .values({
        id,
        name: input.name,
        matchCriteria: input.matchCriteria,
        payloadTemplate: input.payloadTemplate,
        targetEndpoint: input.targetEndpoint,
        isActive: true,
        priority: input.priority,
        scopeImapAccountId: input.scopeImapAccountId ?? null,
        scopeCategoryId: input.scopeCategoryId ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    this.logger.debug('Created routing rule', { id, name: input.name });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async update(id: RoutingRuleId, input: UpdateRoutingRuleInput, tx?: DbClient): Promise<RoutingRule> {
    const client = tx ?? this.db;
    const updates: Partial<typeof routingRules.$inferInsert> = { updatedAt: new Date() };

    if (input.name !== undefined) updates.name = input.name;
    if (input.matchCriteria !== undefined) updates.matchCriteria = input.matchCriteria;
    if (input.payloadTemplate !== undefined) updates.payloadTemplate = input.payloadTemplate;
    if (input.targetEndpoint !== undefined) updates.targetEndpoint = input.targetEndpoint;
    if (input.isActive !== undefined) updates.isActive = input.isActive;
    if (input.priority !== undefined) updates.priority = input.priority;

    const [row] = await client
      .update(routingRules)
      .set(updates)
      .where(eq(routingRules.id, id))
      .returning();

    if (!row) throw new RoutingRuleNotFoundError(id);
    this.logger.debug('Updated routing rule', { id });
    return this.toDomain(row);
  }

  async delete(id: RoutingRuleId, tx?: DbClient): Promise<void> {
    const client = tx ?? this.db;
    await client.delete(routingRules).where(eq(routingRules.id, id));
    this.logger.debug('Deleted routing rule', { id });
  }

  private toDomain(row: RoutingRuleRow): RoutingRule {
    return {
      id: createRoutingRuleId(row.id),
      name: row.name,
      matchCriteria: row.matchCriteria,
      payloadTemplate: row.payloadTemplate,
      targetEndpoint: row.targetEndpoint,
      isActive: row.isActive,
      priority: row.priority,
      scopeImapAccountId: row.scopeImapAccountId
        ? createImapAccountId(row.scopeImapAccountId)
        : null,
      scopeCategoryId: row.scopeCategoryId
        ? createCategoryId(row.scopeCategoryId)
        : null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
