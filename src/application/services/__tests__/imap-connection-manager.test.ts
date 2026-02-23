import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ImapConnectionManager } from '../imap-connection-manager.js';
import type { BackoffConfig } from '../imap-connection-manager.js';
import type { EmailIngestionService, IngestionResult } from '../email-ingestion-service.js';
import type { ImapClientFactory, MetricsCollector } from '../../ports/index.js';
import type { EncryptionService } from '../../ports/index.js';
import type { ImapAccountRepository } from '../../../domain/repositories/index.js';
import type { ImapAccount } from '../../../domain/entities/index.js';
import { PollingStrategy, FetchStrategy } from '../../../domain/value-objects/index.js';
import { createImapAccountId } from '../../../shared/types/index.js';
import type { ImapAccountId } from '../../../shared/types/index.js';
import { success, failure } from '../../../shared/result/index.js';
import { ImapConnectionError } from '../../../shared/errors/index.js';
import type { Logger } from '../../../shared/logger/index.js';

function createMockMetricsCollector(): MetricsCollector {
  return {
    incrementEmailsIngested: vi.fn(),
    incrementRuleMatch: vi.fn(),
    incrementDispatchSuccess: vi.fn(),
    incrementDispatchFailure: vi.fn(),
    incrementDispatchDeadLettered: vi.fn(),
    observeImapPollDuration: vi.fn(),
    observeApiRequestLatency: vi.fn(),
    setActiveImapConnections: vi.fn(),
    getMetricsContentType: vi.fn().mockReturnValue('text/plain'),
    getMetrics: vi.fn().mockResolvedValue(''),
  };
}

function createMockLogger(): Logger {
  const logger: Logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
  return logger;
}

function buildMockAccount(overrides?: Partial<ImapAccount>): ImapAccount {
  return {
    id: createImapAccountId('acc-1'),
    name: 'Test Account',
    connectionConfig: {
      host: 'imap.test.com',
      port: 993,
      tls: true,
      username: 'user@test.com',
      encryptedPassword: 'encrypted-pass',
      pollingStrategy: PollingStrategy.INTERVAL,
      pollingIntervalMs: 100, // Short for testing
      fetchStrategy: FetchStrategy.UNSEEN,
    },
    health: {
      connectionState: 'DISCONNECTED',
      lastSuccessfulPoll: null,
      consecutiveErrors: 0,
      lastError: null,
    },
    retentionTtlDays: null,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function buildIngestionResult(overrides?: Partial<IngestionResult>): IngestionResult {
  return {
    accountId: createImapAccountId('acc-1'),
    totalFetched: 0,
    successCount: 0,
    failureCount: 0,
    duplicateCount: 0,
    errors: [],
    ...overrides,
  };
}

const defaultBackoffConfig: BackoffConfig = {
  baseDelayMs: 50,
  maxDelayMs: 500,
  multiplier: 2,
  alertThreshold: 3,
};

describe('ImapConnectionManager', () => {
  let manager: ImapConnectionManager;
  let mockIngestionService: EmailIngestionService;
  let mockImapAccountRepo: ImapAccountRepository;
  let mockClientFactory: ImapClientFactory;
  let mockEncryption: EncryptionService;
  let mockMetricsCollector: MetricsCollector;
  let logger: Logger;

  const accountId = createImapAccountId('acc-1');

  beforeEach(() => {
    vi.useFakeTimers();
    logger = createMockLogger();

    mockIngestionService = {
      ingestFromAccount: vi.fn().mockResolvedValue(success(buildIngestionResult())),
    } as unknown as EmailIngestionService;

    mockImapAccountRepo = {
      findById: vi.fn().mockResolvedValue(buildMockAccount()),
      findAll: vi.fn().mockResolvedValue([]),
      findAllActive: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      update: vi.fn(),
      updateHealth: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn(),
    };

    mockClientFactory = {
      create: vi.fn(),
    };

    mockEncryption = {
      encrypt: vi.fn().mockReturnValue('encrypted'),
      decrypt: vi.fn().mockReturnValue('decrypted-password'),
    };

    mockMetricsCollector = createMockMetricsCollector();

    manager = new ImapConnectionManager(
      mockIngestionService,
      mockImapAccountRepo,
      mockClientFactory,
      mockEncryption,
      defaultBackoffConfig,
      mockMetricsCollector,
      logger,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('startPolling', () => {
    it('should start polling for an active account', async () => {
      await manager.startPolling(accountId);

      expect(manager.isPolling(accountId)).toBe(true);
      expect(manager.getActivePollerCount()).toBe(1);
    });

    it('should not start duplicate poller for same account', async () => {
      await manager.startPolling(accountId);
      await manager.startPolling(accountId);

      expect(manager.getActivePollerCount()).toBe(1);
      expect(logger.warn).toHaveBeenCalledWith(
        'Polling already active for account',
        expect.any(Object),
      );
    });

    it('should throw if account not found', async () => {
      vi.mocked(mockImapAccountRepo.findById).mockResolvedValue(null);

      await expect(manager.startPolling(accountId)).rejects.toThrow('IMAP account not found');
    });

    it('should throw if account is not active', async () => {
      vi.mocked(mockImapAccountRepo.findById).mockResolvedValue(
        buildMockAccount({ isActive: false }),
      );

      await expect(manager.startPolling(accountId)).rejects.toThrow('IMAP account not found');
    });
  });

  describe('stopPolling', () => {
    it('should stop an active poller', async () => {
      await manager.startPolling(accountId);

      manager.stopPolling(accountId);

      // Allow the loop to process the abort
      await vi.advanceTimersByTimeAsync(200);

      expect(manager.isPolling(accountId)).toBe(false);
    });

    it('should be safe to call for non-existent account', async () => {
      manager.stopPolling(accountId);

      expect(logger.warn).toHaveBeenCalledWith(
        'No active poller found for account',
        expect.any(Object),
      );
    });
  });

  describe('startAll', () => {
    it('should start polling for all active accounts', async () => {
      const accounts = [
        buildMockAccount({ id: createImapAccountId('acc-1') }),
        buildMockAccount({ id: createImapAccountId('acc-2') }),
      ];
      vi.mocked(mockImapAccountRepo.findAllActive).mockResolvedValue(accounts);
      vi.mocked(mockImapAccountRepo.findById)
        .mockResolvedValueOnce(accounts[0]!)
        .mockResolvedValueOnce(accounts[1]!);

      await manager.startAll();

      expect(manager.getActivePollerCount()).toBe(2);
    });

    it('should continue starting others if one account fails', async () => {
      const accounts = [
        buildMockAccount({ id: createImapAccountId('acc-1'), isActive: false }),
        buildMockAccount({ id: createImapAccountId('acc-2') }),
      ];
      vi.mocked(mockImapAccountRepo.findAllActive).mockResolvedValue(accounts);
      vi.mocked(mockImapAccountRepo.findById)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(accounts[1]!);

      await manager.startAll();

      expect(manager.isPolling(createImapAccountId('acc-2'))).toBe(true);
      expect(logger.error).toHaveBeenCalledWith(
        'Failed to start poller for account',
        expect.any(Object),
      );
    });
  });

  describe('stopAll', () => {
    it('should stop all active pollers', async () => {
      const accounts = [
        buildMockAccount({ id: createImapAccountId('acc-1') }),
        buildMockAccount({ id: createImapAccountId('acc-2') }),
      ];
      vi.mocked(mockImapAccountRepo.findAllActive).mockResolvedValue(accounts);
      vi.mocked(mockImapAccountRepo.findById)
        .mockResolvedValueOnce(accounts[0]!)
        .mockResolvedValueOnce(accounts[1]!);

      await manager.startAll();
      manager.stopAll();

      await vi.advanceTimersByTimeAsync(200);

      expect(manager.getActivePollerCount()).toBe(0);
    });
  });

  describe('interval loop behavior', () => {
    it('should call ingestionService.ingestFromAccount on each cycle', async () => {
      await manager.startPolling(accountId);

      // Let the first cycle run
      await vi.advanceTimersByTimeAsync(10);

      expect(mockIngestionService.ingestFromAccount).toHaveBeenCalledWith(
        accountId,
        expect.any(String),
      );
    });

    it('should update health to CONNECTED on success', async () => {
      await manager.startPolling(accountId);
      await vi.advanceTimersByTimeAsync(10);

      expect(mockImapAccountRepo.updateHealth).toHaveBeenCalledWith(
        accountId,
        expect.objectContaining({
          connectionState: 'CONNECTED',
          consecutiveErrors: 0,
          lastError: null,
        }),
      );
    });

    it('should update health to DISCONNECTED on failure below threshold', async () => {
      vi.mocked(mockIngestionService.ingestFromAccount).mockResolvedValue(
        failure(new ImapConnectionError('imap.test.com', 'Connection refused')),
      );

      await manager.startPolling(accountId);
      await vi.advanceTimersByTimeAsync(10);

      expect(mockImapAccountRepo.updateHealth).toHaveBeenCalledWith(
        accountId,
        expect.objectContaining({
          connectionState: 'DISCONNECTED',
          consecutiveErrors: 1,
        }),
      );
    });

    it('should update health to ERROR after alertThreshold failures', async () => {
      vi.mocked(mockIngestionService.ingestFromAccount).mockResolvedValue(
        failure(new ImapConnectionError('imap.test.com', 'Down')),
      );

      await manager.startPolling(accountId);

      // Run enough cycles to exceed threshold (3)
      for (let i = 0; i < 4; i++) {
        await vi.advanceTimersByTimeAsync(600);
      }

      const calls = vi.mocked(mockImapAccountRepo.updateHealth).mock.calls;
      const lastCall = calls[calls.length - 1];
      expect(lastCall?.[1]).toMatchObject({
        connectionState: 'ERROR',
      });
    });

    it('should log error when alert threshold is exceeded', async () => {
      vi.mocked(mockIngestionService.ingestFromAccount).mockResolvedValue(
        failure(new ImapConnectionError('imap.test.com', 'Down')),
      );

      await manager.startPolling(accountId);

      // Run enough cycles to hit threshold
      for (let i = 0; i < 4; i++) {
        await vi.advanceTimersByTimeAsync(600);
      }

      expect(logger.error).toHaveBeenCalledWith(
        'IMAP account has exceeded consecutive failure threshold',
        expect.objectContaining({
          accountId,
          alertThreshold: 3,
        }),
      );
    });
  });

  describe('calculateBackoffDelay', () => {
    it('should return approximately baseDelay for first failure (with jitter)', () => {
      const delay = manager.calculateBackoffDelay(1);
      // 50 * 2^0 = 50, with +-25% jitter → [37.5, 62.5]
      expect(delay).toBeGreaterThanOrEqual(37.5);
      expect(delay).toBeLessThanOrEqual(62.5);
    });

    it('should apply exponential growth (with jitter)', () => {
      const delay2 = manager.calculateBackoffDelay(2);
      // 50 * 2^1 = 100, with +-25% jitter → [75, 125]
      expect(delay2).toBeGreaterThanOrEqual(75);
      expect(delay2).toBeLessThanOrEqual(125);

      const delay3 = manager.calculateBackoffDelay(3);
      // 50 * 2^2 = 200, with +-25% jitter → [150, 250]
      expect(delay3).toBeGreaterThanOrEqual(150);
      expect(delay3).toBeLessThanOrEqual(250);
    });

    it('should cap at approximately maxDelay (with jitter)', () => {
      const delay = manager.calculateBackoffDelay(10);
      // Capped at 500, with +-25% jitter → [375, 625]
      expect(delay).toBeGreaterThanOrEqual(375);
      expect(delay).toBeLessThanOrEqual(625);
    });
  });

  describe('getActivePollerCount', () => {
    it('should return 0 when no pollers are active', () => {
      expect(manager.getActivePollerCount()).toBe(0);
    });
  });

  describe('isPolling', () => {
    it('should return false for non-polling account', () => {
      expect(manager.isPolling(accountId)).toBe(false);
    });
  });
});
