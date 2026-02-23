import type { AuditLogId } from '../../shared/types/index.js';

export interface AuditLog {
  readonly id: AuditLogId;
  readonly actor: string;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly previousValue: unknown;
  readonly newValue: unknown;
  readonly timestamp: Date;
}

export interface CreateAuditLogInput {
  readonly actor: string;
  readonly action: string;
  readonly resourceType: string;
  readonly resourceId: string;
  readonly previousValue?: unknown;
  readonly newValue?: unknown;
}
