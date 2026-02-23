import { ImapFlow } from 'imapflow';
import type { ImapClientFactory, EncryptionService, MetricsCollector } from '../ports/index.js';
import type { ImapAccountRepository } from '../../domain/repositories/index.js';
import type { ImapAccount, ImapAccountHealth } from '../../domain/entities/index.js';
import { ConnectionState } from '../../domain/entities/index.js';
import { PollingStrategy } from '../../domain/value-objects/index.js';
import type { ImapAccountId, CorrelationId } from '../../shared/types/index.js';
import { createCorrelationId } from '../../shared/types/index.js';
import { ImapAccountNotFoundError } from '../../shared/errors/index.js';
import type { Logger } from '../../shared/logger/index.js';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { EmailIngestionService } from './email-ingestion-service.js';

export interface BackoffConfig {
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly multiplier: number;
  readonly alertThreshold: number;
}

interface PollerState {
  readonly accountId: ImapAccountId;
  readonly strategy: PollingStrategy;
  abortController: AbortController;
  consecutiveErrors: number;
  lastSuccessfulPoll: Date | null;
  isRunning: boolean;
}

export class ImapConnectionManager {
  private readonly logger: Logger;
  private readonly activePollers = new Map<string, PollerState>();

  constructor(
    private readonly emailIngestionService: EmailIngestionService,
    private readonly imapAccountRepository: ImapAccountRepository,
    private readonly imapClientFactory: ImapClientFactory,
    private readonly encryptionService: EncryptionService,
    private readonly backoffConfig: BackoffConfig,
    private readonly metricsCollector: MetricsCollector,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'ImapConnectionManager' });
  }

  async startPolling(accountId: ImapAccountId): Promise<void> {
    if (this.activePollers.has(accountId)) {
      this.logger.warn('Polling already active for account', { accountId });
      return;
    }

    const account = await this.imapAccountRepository.findById(accountId);
    if (!account || !account.isActive) {
      throw new ImapAccountNotFoundError(accountId);
    }

    const abortController = new AbortController();
    const pollerState: PollerState = {
      accountId,
      strategy: account.connectionConfig.pollingStrategy,
      abortController,
      consecutiveErrors: 0,
      lastSuccessfulPoll: null,
      isRunning: true,
    };

    this.activePollers.set(accountId, pollerState);
    this.metricsCollector.setActiveImapConnections(this.activePollers.size);
    this.logger.info('Starting poller for account', {
      accountId,
      strategy: pollerState.strategy,
    });

    if (account.connectionConfig.pollingStrategy === PollingStrategy.IDLE) {
      void this.runIdleLoop(pollerState, account).catch((error: unknown) => {
        this.logger.error('IDLE loop terminated unexpectedly', {
          accountId,
          error: error instanceof Error ? error.message : String(error),
        });
      });
    } else {
      void this.runIntervalLoop(pollerState, account).catch((error: unknown) => {
        this.logger.error('Interval loop terminated unexpectedly', {
          accountId,
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }
  }

  stopPolling(accountId: ImapAccountId): void {
    const state = this.activePollers.get(accountId);
    if (!state) {
      this.logger.warn('No active poller found for account', { accountId });
      return;
    }

    state.abortController.abort();
    this.logger.info('Stop signal sent for account poller', { accountId });
  }

  async startAll(): Promise<void> {
    const activeAccounts = await this.imapAccountRepository.findAllActive();
    this.logger.info('Starting pollers for all active accounts', {
      count: activeAccounts.length,
    });

    for (const account of activeAccounts) {
      try {
        await this.startPolling(account.id);
      } catch (error) {
        this.logger.error('Failed to start poller for account', {
          accountId: account.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  stopAll(): void {
    this.logger.info('Stopping all pollers', { count: this.activePollers.size });
    const accountIds = Array.from(this.activePollers.keys());
    for (const id of accountIds) {
      this.stopPolling(id as ImapAccountId);
    }
  }

  getActivePollerCount(): number {
    return this.activePollers.size;
  }

  isPolling(accountId: ImapAccountId): boolean {
    return this.activePollers.has(accountId);
  }

  private async runIntervalLoop(state: PollerState, account: ImapAccount): Promise<void> {
    const { signal } = state.abortController;

    while (!signal.aborted) {
      const correlationId = createCorrelationId(randomUUID());
      const pollStart = performance.now();

      try {
        const result = await this.emailIngestionService.ingestFromAccount(
          state.accountId,
          correlationId,
        );

        this.metricsCollector.observeImapPollDuration(
          state.accountId,
          performance.now() - pollStart,
        );

        if (result.ok) {
          state.consecutiveErrors = 0;
          state.lastSuccessfulPoll = new Date();
          await this.updateHealthSuccess(state);

          this.logger.info('Poll cycle completed', {
            accountId: state.accountId,
            correlationId,
            fetched: result.value.totalFetched,
            ingested: result.value.successCount,
            duplicates: result.value.duplicateCount,
            failures: result.value.failureCount,
          });
        } else {
          state.consecutiveErrors++;
          await this.updateHealthError(state, result.error.message);
          this.checkAlertThreshold(state);
        }
      } catch (error) {
        this.metricsCollector.observeImapPollDuration(
          state.accountId,
          performance.now() - pollStart,
        );
        state.consecutiveErrors++;
        const message = error instanceof Error ? error.message : String(error);
        await this.updateHealthError(state, message);
        this.checkAlertThreshold(state);
      }

      const delay =
        state.consecutiveErrors > 0
          ? this.calculateBackoffDelay(state.consecutiveErrors)
          : account.connectionConfig.pollingIntervalMs;

      await this.sleep(delay, signal);
    }

    state.isRunning = false;
    this.activePollers.delete(state.accountId);
    this.metricsCollector.setActiveImapConnections(this.activePollers.size);
    this.logger.info('Polling stopped for account', { accountId: state.accountId });
  }

  private async runIdleLoop(state: PollerState, account: ImapAccount): Promise<void> {
    const { signal } = state.abortController;

    while (!signal.aborted) {
      let idleClient: ImapFlow | null = null;

      try {
        const decryptedPassword = this.encryptionService.decrypt(
          account.connectionConfig.encryptedPassword,
        );

        idleClient = new ImapFlow({
          host: account.connectionConfig.host,
          port: account.connectionConfig.port,
          secure: account.connectionConfig.tls,
          auth: {
            user: account.connectionConfig.username,
            pass: decryptedPassword,
          },
          logger: false,
        });

        await idleClient.connect();
        const lock = await idleClient.getMailboxLock('INBOX');

        try {
          state.consecutiveErrors = 0;
          state.lastSuccessfulPoll = new Date();
          await this.updateHealthSuccess(state);

          // Initial fetch of existing unseen messages
          const correlationId = createCorrelationId(randomUUID());
          await this.triggerIngestion(state, correlationId);

          // Listen for new messages via IDLE
          const abortPromise = new Promise<void>((resolve) => {
            signal.addEventListener('abort', () => { resolve(); }, { once: true });
          });

          const currentClient = idleClient;
          const connectionEndPromise = new Promise<void>((resolve) => {
            currentClient.on('close', () => { resolve(); });
            currentClient.on('error', () => { resolve(); });
          });

          idleClient.on('exists', (data: { count: number; prevCount: number }) => {
            if (data.count > data.prevCount) {
              this.logger.info('New messages detected via IDLE', {
                accountId: state.accountId,
                newCount: data.count - data.prevCount,
              });
              const idleCorrelationId = createCorrelationId(randomUUID());
              void this.triggerIngestion(state, idleCorrelationId);
            }
          });

          await Promise.race([abortPromise, connectionEndPromise]);
        } finally {
          lock.release();
        }
      } catch (error) {
        state.consecutiveErrors++;
        const message = error instanceof Error ? error.message : String(error);
        await this.updateHealthError(state, message);
        this.checkAlertThreshold(state);

        const delay = this.calculateBackoffDelay(state.consecutiveErrors);
        await this.sleep(delay, signal);
      } finally {
        if (idleClient) {
          try {
            await idleClient.logout();
          } catch {
            // Ignore cleanup errors
          }
        }
      }
    }

    state.isRunning = false;
    this.activePollers.delete(state.accountId);
    this.metricsCollector.setActiveImapConnections(this.activePollers.size);
    this.logger.info('IDLE polling stopped for account', { accountId: state.accountId });
  }

  private async triggerIngestion(state: PollerState, correlationId: CorrelationId): Promise<void> {
    try {
      const result = await this.emailIngestionService.ingestFromAccount(
        state.accountId,
        correlationId,
      );

      if (result.ok) {
        state.consecutiveErrors = 0;
        state.lastSuccessfulPoll = new Date();
        this.logger.info('IDLE-triggered ingestion completed', {
          accountId: state.accountId,
          correlationId,
          fetched: result.value.totalFetched,
          ingested: result.value.successCount,
        });
      } else {
        this.logger.error('IDLE-triggered ingestion failed', {
          accountId: state.accountId,
          correlationId,
          error: result.error.message,
        });
      }
    } catch (error) {
      this.logger.error('IDLE-triggered ingestion threw error', {
        accountId: state.accountId,
        correlationId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  calculateBackoffDelay(consecutiveErrors: number): number {
    const delay =
      this.backoffConfig.baseDelayMs *
      Math.pow(this.backoffConfig.multiplier, consecutiveErrors - 1);
    const cappedDelay = Math.min(delay, this.backoffConfig.maxDelayMs);
    // Add +-25% jitter to prevent thundering herd
    const jitter = cappedDelay * 0.25 * (2 * Math.random() - 1);
    return Math.max(0, cappedDelay + jitter);
  }

  private checkAlertThreshold(state: PollerState): void {
    if (state.consecutiveErrors >= this.backoffConfig.alertThreshold) {
      this.logger.error('IMAP account has exceeded consecutive failure threshold', {
        accountId: state.accountId,
        consecutiveErrors: state.consecutiveErrors,
        alertThreshold: this.backoffConfig.alertThreshold,
      });
    }
  }

  private async updateHealthSuccess(state: PollerState): Promise<void> {
    const health: ImapAccountHealth = {
      connectionState: ConnectionState.CONNECTED,
      lastSuccessfulPoll: state.lastSuccessfulPoll,
      consecutiveErrors: 0,
      lastError: null,
    };
    await this.imapAccountRepository.updateHealth(state.accountId, health);
  }

  private async updateHealthError(state: PollerState, errorMessage: string): Promise<void> {
    const health: ImapAccountHealth = {
      connectionState:
        state.consecutiveErrors >= this.backoffConfig.alertThreshold
          ? ConnectionState.ERROR
          : ConnectionState.DISCONNECTED,
      lastSuccessfulPoll: state.lastSuccessfulPoll,
      consecutiveErrors: state.consecutiveErrors,
      lastError: errorMessage,
    };
    await this.imapAccountRepository.updateHealth(state.accountId, health);
  }

  private sleep(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      if (signal.aborted) {
        resolve();
        return;
      }
      const timeout = setTimeout(resolve, ms);
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timeout);
          resolve();
        },
        { once: true },
      );
    });
  }
}
