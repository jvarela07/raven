import type { CategoryId, ExternalEntityId, CorrelationId } from '../../shared/types/index.js';
import type { AccessStatus } from '../value-objects/index.js';
import type { DomainEvent } from './domain-event.js';

export interface AccessStatusChangedEvent extends DomainEvent {
  readonly type: 'ACCESS_STATUS_CHANGED';
  readonly categoryId: CategoryId;
  readonly externalEntityId: ExternalEntityId;
  readonly previousStatus: AccessStatus;
  readonly newStatus: AccessStatus;
  readonly changedBy: string;
}

export function createAccessStatusChangedEvent(
  categoryId: CategoryId,
  externalEntityId: ExternalEntityId,
  previousStatus: AccessStatus,
  newStatus: AccessStatus,
  changedBy: string,
  correlationId: CorrelationId,
): AccessStatusChangedEvent {
  return {
    type: 'ACCESS_STATUS_CHANGED',
    categoryId,
    externalEntityId,
    previousStatus,
    newStatus,
    changedBy,
    occurredAt: new Date(),
    correlationId,
  };
}
