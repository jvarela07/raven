import { eq, and, desc } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import { auditLogs } from '../schema/index.js';
import type { AuditLogRepository } from '../../../domain/repositories/index.js';
import type { AuditLog, CreateAuditLogInput } from '../../../domain/entities/index.js';
import type { AuditLogId } from '../../../shared/types/index.js';
import { createAuditLogId } from '../../../shared/types/index.js';
import type { Database, DbClient } from '../db.js';
import type { Logger } from '../../../shared/logger/index.js';

type AuditLogRow = typeof auditLogs.$inferSelect;

export class PostgresAuditLogRepository implements AuditLogRepository {
  private readonly logger: Logger;

  constructor(
    private readonly db: Database,
    logger: Logger,
  ) {
    this.logger = logger.child({ repository: 'PostgresAuditLogRepository' });
  }

  async create(input: CreateAuditLogInput, tx?: DbClient): Promise<AuditLog> {
    const client = tx ?? this.db;
    const id = uuidv7();
    const now = new Date();

    const [row] = await client
      .insert(auditLogs)
      .values({
        id,
        actor: input.actor,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        previousValue: input.previousValue ?? null,
        newValue: input.newValue ?? null,
        timestamp: now,
      })
      .returning();

    this.logger.debug('Created audit log entry', { id, action: input.action });
    if (!row) throw new Error('Unexpected: INSERT did not return a row');
    return this.toDomain(row);
  }

  async findById(id: AuditLogId, tx?: DbClient): Promise<AuditLog | null> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.id, id));
    const row = rows[0];
    if (!row) return null;
    return this.toDomain(row);
  }

  async findByResource(
    resourceType: string,
    resourceId: string,
    tx?: DbClient,
  ): Promise<ReadonlyArray<AuditLog>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.resourceType, resourceType),
          eq(auditLogs.resourceId, resourceId),
        ),
      )
      .orderBy(desc(auditLogs.timestamp));
    return rows.map((r) => this.toDomain(r));
  }

  async findByActor(actor: string, tx?: DbClient): Promise<ReadonlyArray<AuditLog>> {
    const client = tx ?? this.db;
    const rows = await client
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.actor, actor))
      .orderBy(desc(auditLogs.timestamp));
    return rows.map((r) => this.toDomain(r));
  }

  private toDomain(row: AuditLogRow): AuditLog {
    return {
      id: createAuditLogId(row.id),
      actor: row.actor,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      previousValue: row.previousValue ?? null,
      newValue: row.newValue ?? null,
      timestamp: row.timestamp,
    };
  }
}
