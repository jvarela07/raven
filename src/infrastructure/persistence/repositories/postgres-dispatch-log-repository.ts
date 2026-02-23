import { eq, and, gte, count } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { ruleDispatchLogs } from '../schema/index.js';
import type { DispatchLogRepository } from '../../../domain/repositories/index.js';
import type {
  RuleDispatchLog,
  CreateDispatchLogInput,
} from '../../../domain/entities/index.js';
import type { RuleDispatchLogId, IngestedEmailId, RoutingRuleId } from '../../../shared/types/index.js';
import {
  createRuleDispatchLogId,
  createIngestedEmailId,
  createRoutingRuleId,
} from '../../../shared/types/index.js';
import type { DispatchStatus } from '../../../domain/entities/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type DispatchLogRow = typeof ruleDispatchLogs.$inferSelect;

export class PostgresDispatchLogRepository implements DispatchLogRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresDispatchLogRepository' });
  }

  async findById(id: RuleDispatchLogId, tx?: DbClient): Promise<RuleDispatchLog | null> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(ruleDispatchLogs)
      .where(eq(ruleDispatchLogs.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByEmailId(
    emailId: IngestedEmailId,
    tx?: DbClient,
  ): Promise<ReadonlyArray<RuleDispatchLog>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(ruleDispatchLogs)
      .where(eq(ruleDispatchLogs.ingestedEmailId, emailId));
    return rows.map((row) => this.toDomain(row));
  }

  async findByRuleId(
    ruleId: RoutingRuleId,
    tx?: DbClient,
  ): Promise<ReadonlyArray<RuleDispatchLog>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(ruleDispatchLogs)
      .where(eq(ruleDispatchLogs.routingRuleId, ruleId));
    return rows.map((row) => this.toDomain(row));
  }

  async create(input: CreateDispatchLogInput, tx?: DbClient): Promise<RuleDispatchLog> {
    const client = tx ?? this.db;
    const id = uuidv7();

    const [row] = await client
      .insert(ruleDispatchLogs)
      .values({
        id,
        ingestedEmailId: input.ingestedEmailId,
        routingRuleId: input.routingRuleId,
        status: input.status,
        httpStatusCode: input.httpStatusCode ?? null,
        latencyMs: input.latencyMs ?? null,
        responseSummary: input.responseSummary ?? null,
        errorMessage: input.errorMessage ?? null,
        attemptNumber: input.attemptNumber,
        dispatchedAt: new Date(),
      })
      .returning();

    this.logger.debug('Created dispatch log', {
      id,
      emailId: input.ingestedEmailId,
      ruleId: input.routingRuleId,
      status: input.status,
    });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async countByStatusSince(status: string, since: Date, tx?: DbClient): Promise<number> {
    const client = tx ?? this.db;
    const [result] = await client
      .select({ value: count() })
      .from(ruleDispatchLogs)
      .where(
        and(
          eq(ruleDispatchLogs.status, status as typeof ruleDispatchLogs.status.enumValues[number]),
          gte(ruleDispatchLogs.dispatchedAt, since),
        ),
      );
    return result?.value ?? 0;
  }

  private toDomain(row: DispatchLogRow): RuleDispatchLog {
    return {
      id: createRuleDispatchLogId(row.id),
      ingestedEmailId: createIngestedEmailId(row.ingestedEmailId),
      routingRuleId: createRoutingRuleId(row.routingRuleId),
      status: row.status as DispatchStatus,
      httpStatusCode: row.httpStatusCode,
      latencyMs: row.latencyMs,
      responseSummary: row.responseSummary,
      errorMessage: row.errorMessage,
      attemptNumber: row.attemptNumber,
      dispatchedAt: row.dispatchedAt,
    };
  }
}
