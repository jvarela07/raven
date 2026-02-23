import type { CorrelationId } from '../../shared/types/index.js';

export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: Date;
  readonly correlationId: CorrelationId;
}

export type DomainEventHandler<T extends DomainEvent> = (event: T) => Promise<void>;

export interface EventBus {
  publish<T extends DomainEvent>(event: T): Promise<void>;
  subscribe<T extends DomainEvent>(eventType: string, handler: DomainEventHandler<T>): void;
}
