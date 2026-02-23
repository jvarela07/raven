import type { DomainEvent, DomainEventHandler, EventBus } from '../../domain/events/index.js';
import type { Logger } from '../../shared/logger/index.js';

export class InProcessEventBus implements EventBus {
  private readonly handlers = new Map<string, DomainEventHandler<DomainEvent>[]>();

  constructor(private readonly logger: Logger) {}

  subscribe<T extends DomainEvent>(eventType: string, handler: DomainEventHandler<T>): void {
    const existing = this.handlers.get(eventType) ?? [];
    existing.push(handler as DomainEventHandler<DomainEvent>);
    this.handlers.set(eventType, existing);
    this.logger.debug('Event handler registered', { eventType });
  }

  async publish<T extends DomainEvent>(event: T): Promise<void> {
    const handlers = this.handlers.get(event.type) ?? [];
    this.logger.debug('Publishing event', {
      eventType: event.type,
      handlerCount: handlers.length,
      correlationId: event.correlationId,
    });

    for (const handler of handlers) {
      try {
        await handler(event);
      } catch (error) {
        this.logger.error('Event handler failed', {
          eventType: event.type,
          correlationId: event.correlationId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }
}
