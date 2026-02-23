import type { AuditLog, CreateAuditLogInput } from '../entities/index.js';
import type { AuditLogId } from '../../shared/types/index.js';

export interface AuditLogRepository {
  create(input: CreateAuditLogInput): Promise<AuditLog>;
  findById(id: AuditLogId): Promise<AuditLog | null>;
  findByResource(resourceType: string, resourceId: string): Promise<ReadonlyArray<AuditLog>>;
  findByActor(actor: string): Promise<ReadonlyArray<AuditLog>>;
}
