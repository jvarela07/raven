import type { ImapAccountRepository, DispatchLogRepository } from '../../domain/repositories/index.js';
import type { HttpDispatcher } from '../ports/index.js';
import type { EventBus } from '../../domain/events/index.js';
import type { EmailIngestedEvent } from '../../domain/events/email-events.js';
import type { Logger } from '../../shared/logger/index.js';

export interface AlertingConfig {
  readonly enabled: boolean;
  readonly webhookUrls: ReadonlyArray<string>;
  readonly thresholds: {
    readonly consecutiveImapFailures: number;
    readonly deadLetterRatePerMinute: number;
    readonly ingestionZeroMinutes: number;
  };
}

interface AlertPayload {
  readonly type: string;
  readonly message: string;
  readonly timestamp: string;
  readonly details: Record<string, unknown>;
}

export class AlertingService {
  private readonly logger: Logger;
  private lastIngestionTimestamp: Date;

  constructor(
    private readonly imapAccountRepo: ImapAccountRepository,
    private readonly dispatchLogRepo: DispatchLogRepository,
    private readonly httpDispatcher: HttpDispatcher,
    private readonly config: AlertingConfig,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'AlertingService' });
    this.lastIngestionTimestamp = new Date();
  }

  initialize(eventBus: EventBus): void {
    eventBus.subscribe<EmailIngestedEvent>('EMAIL_INGESTED', () => {
      this.lastIngestionTimestamp = new Date();
      return Promise.resolve();
    });
    this.logger.info('AlertingService initialized');
  }

  recordIngestion(): void {
    this.lastIngestionTimestamp = new Date();
  }

  async checkAlerts(): Promise<void> {
    if (!this.config.enabled) return;

    await this.checkImapFailures();
    await this.checkDeadLetterRate();
    this.checkIngestionCanary();
  }

  private async checkImapFailures(): Promise<void> {
    const accounts = await this.imapAccountRepo.findAllActive();
    for (const account of accounts) {
      if (account.health.consecutiveErrors >= this.config.thresholds.consecutiveImapFailures) {
        await this.sendAlert({
          type: 'IMAP_FAILURE',
          message: `IMAP account "${account.name}" has ${account.health.consecutiveErrors} consecutive errors`,
          timestamp: new Date().toISOString(),
          details: {
            accountId: account.id,
            accountName: account.name,
            consecutiveErrors: account.health.consecutiveErrors,
            lastError: account.health.lastError,
          },
        });
      }
    }
  }

  private async checkDeadLetterRate(): Promise<void> {
    const oneMinuteAgo = new Date(Date.now() - 60_000);
    const deadLetterCount = await this.dispatchLogRepo.countByStatusSince('DEAD_LETTERED', oneMinuteAgo);
    if (deadLetterCount >= this.config.thresholds.deadLetterRatePerMinute) {
      await this.sendAlert({
        type: 'DEAD_LETTER_RATE',
        message: `Dead letter rate exceeded: ${deadLetterCount} in the last minute`,
        timestamp: new Date().toISOString(),
        details: { deadLetterCount, threshold: this.config.thresholds.deadLetterRatePerMinute },
      });
    }
  }

  private checkIngestionCanary(): void {
    const minutesSinceLastIngestion = (Date.now() - this.lastIngestionTimestamp.getTime()) / 60_000;
    if (minutesSinceLastIngestion >= this.config.thresholds.ingestionZeroMinutes) {
      void this.sendAlert({
        type: 'INGESTION_CANARY',
        message: `No emails ingested for ${Math.round(minutesSinceLastIngestion)} minutes`,
        timestamp: new Date().toISOString(),
        details: {
          minutesSinceLastIngestion: Math.round(minutesSinceLastIngestion),
          threshold: this.config.thresholds.ingestionZeroMinutes,
        },
      });
    }
  }

  private async sendAlert(payload: AlertPayload): Promise<void> {
    this.logger.error('Alert triggered', { type: payload.type, message: payload.message, details: payload.details });

    const body = JSON.stringify(payload);
    for (const url of this.config.webhookUrls) {
      try {
        await this.httpDispatcher.dispatch(
          {
            url,
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            timeoutMs: 10_000,
            maxRetries: 0,
          },
          body,
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error('Failed to dispatch alert webhook', { url, error: message });
      }
    }
  }
}
