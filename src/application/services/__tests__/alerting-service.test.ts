import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AlertingService, type AlertingConfig } from '../alerting-service.js';
import type { ImapAccountRepository, DispatchLogRepository } from '../../../domain/repositories/index.js';
import type { HttpDispatcher } from '../../ports/index.js';
import type { ImapAccount } from '../../../domain/entities/index.js';
import type { Logger } from '../../../shared/logger/index.js';
import { createImapAccountId } from '../../../shared/types/index.js';

function createMockLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
}

function createMockAccount(overrides: Partial<ImapAccount> = {}): ImapAccount {
  return {
    id: createImapAccountId('00000000-0000-0000-0000-000000000001'),
    name: 'Test Account',
    connectionConfig: {
      host: 'imap.test.com',
      port: 993,
      tls: true,
      username: 'test',
      encryptedPassword: 'encrypted',
      pollingStrategy: 'INTERVAL' as const,
      pollingIntervalMs: 60000,
      fetchStrategy: 'UNSEEN' as const,
    },
    health: {
      connectionState: 'CONNECTED',
      lastSuccessfulPoll: new Date(),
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

const enabledConfig: AlertingConfig = {
  enabled: true,
  webhookUrls: ['https://alerts.example.com/webhook'],
  thresholds: {
    consecutiveImapFailures: 5,
    deadLetterRatePerMinute: 10,
    ingestionZeroMinutes: 10,
  },
};

describe('AlertingService', () => {
  let service: AlertingService;
  let imapAccountRepo: ImapAccountRepository;
  let dispatchLogRepo: DispatchLogRepository;
  let httpDispatcher: HttpDispatcher;
  let logger: Logger;

  beforeEach(() => {
    imapAccountRepo = {
      findById: vi.fn(),
      findAll: vi.fn().mockResolvedValue([]),
      findAllActive: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      update: vi.fn(),
      updateHealth: vi.fn(),
      delete: vi.fn(),
    };
    dispatchLogRepo = {
      findById: vi.fn(),
      findByEmailId: vi.fn(),
      findByRuleId: vi.fn(),
      create: vi.fn(),
      countByStatusSince: vi.fn().mockResolvedValue(0),
    };
    httpDispatcher = {
      dispatch: vi.fn().mockResolvedValue({ ok: true, value: { statusCode: 200, body: 'ok', latencyMs: 50 } }),
    };
    logger = createMockLogger();

    service = new AlertingService(
      imapAccountRepo,
      dispatchLogRepo,
      httpDispatcher,
      enabledConfig,
      logger,
    );
  });

  it('should fire IMAP failure alert when threshold exceeded', async () => {
    const account = createMockAccount({
      health: {
        connectionState: 'ERROR',
        lastSuccessfulPoll: null,
        consecutiveErrors: 7,
        lastError: 'Connection refused',
      },
    });
    vi.mocked(imapAccountRepo.findAllActive).mockResolvedValue([account]);

    await service.checkAlerts();

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(1);
    const [endpoint, body] = vi.mocked(httpDispatcher.dispatch).mock.calls[0]!;
    expect(endpoint.url).toBe('https://alerts.example.com/webhook');
    const payload = JSON.parse(body);
    expect(payload.type).toBe('IMAP_FAILURE');
    expect(payload.details.consecutiveErrors).toBe(7);
  });

  it('should not fire IMAP failure alert when below threshold', async () => {
    const account = createMockAccount({
      health: {
        connectionState: 'ERROR',
        lastSuccessfulPoll: null,
        consecutiveErrors: 3,
        lastError: 'Timeout',
      },
    });
    vi.mocked(imapAccountRepo.findAllActive).mockResolvedValue([account]);

    await service.checkAlerts();

    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
  });

  it('should fire dead letter rate alert when above threshold', async () => {
    vi.mocked(dispatchLogRepo.countByStatusSince).mockResolvedValue(15);

    await service.checkAlerts();

    expect(httpDispatcher.dispatch).toHaveBeenCalled();
    const [, body] = vi.mocked(httpDispatcher.dispatch).mock.calls[0]!;
    const payload = JSON.parse(body);
    expect(payload.type).toBe('DEAD_LETTER_RATE');
    expect(payload.details.deadLetterCount).toBe(15);
  });

  it('should fire ingestion canary alert when no ingestion for N minutes', async () => {
    // Manually set lastIngestionTimestamp to 15 minutes ago
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60_000);
    service['lastIngestionTimestamp'] = fifteenMinutesAgo;

    await service.checkAlerts();

    expect(httpDispatcher.dispatch).toHaveBeenCalled();
    const [, body] = vi.mocked(httpDispatcher.dispatch).mock.calls[0]!;
    const payload = JSON.parse(body);
    expect(payload.type).toBe('INGESTION_CANARY');
  });

  it('should reset canary timer via recordIngestion', async () => {
    service['lastIngestionTimestamp'] = new Date(Date.now() - 15 * 60_000);
    service.recordIngestion();

    await service.checkAlerts();

    // No ingestion canary should fire since we just recorded ingestion
    const calls = vi.mocked(httpDispatcher.dispatch).mock.calls;
    const ingestionAlerts = calls.filter(([, body]) => JSON.parse(body).type === 'INGESTION_CANARY');
    expect(ingestionAlerts).toHaveLength(0);
  });

  it('should dispatch to all configured webhook URLs', async () => {
    const multiUrlConfig: AlertingConfig = {
      ...enabledConfig,
      webhookUrls: ['https://alerts1.example.com/hook', 'https://alerts2.example.com/hook'],
    };
    service = new AlertingService(imapAccountRepo, dispatchLogRepo, httpDispatcher, multiUrlConfig, logger);

    const account = createMockAccount({
      health: { connectionState: 'ERROR', lastSuccessfulPoll: null, consecutiveErrors: 10, lastError: 'fail' },
    });
    vi.mocked(imapAccountRepo.findAllActive).mockResolvedValue([account]);

    await service.checkAlerts();

    expect(httpDispatcher.dispatch).toHaveBeenCalledTimes(2);
    expect(vi.mocked(httpDispatcher.dispatch).mock.calls[0]![0].url).toBe('https://alerts1.example.com/hook');
    expect(vi.mocked(httpDispatcher.dispatch).mock.calls[1]![0].url).toBe('https://alerts2.example.com/hook');
  });

  it('should log but not throw on webhook dispatch failure', async () => {
    vi.mocked(httpDispatcher.dispatch).mockRejectedValue(new Error('network error'));

    const account = createMockAccount({
      health: { connectionState: 'ERROR', lastSuccessfulPoll: null, consecutiveErrors: 10, lastError: 'fail' },
    });
    vi.mocked(imapAccountRepo.findAllActive).mockResolvedValue([account]);

    await expect(service.checkAlerts()).resolves.not.toThrow();
    expect(logger.error).toHaveBeenCalledWith('Failed to dispatch alert webhook', expect.objectContaining({ error: 'network error' }));
  });

  it('should skip all checks when disabled', async () => {
    const disabledConfig: AlertingConfig = { ...enabledConfig, enabled: false };
    service = new AlertingService(imapAccountRepo, dispatchLogRepo, httpDispatcher, disabledConfig, logger);

    service['lastIngestionTimestamp'] = new Date(Date.now() - 30 * 60_000);
    vi.mocked(dispatchLogRepo.countByStatusSince).mockResolvedValue(100);

    await service.checkAlerts();

    expect(imapAccountRepo.findAllActive).not.toHaveBeenCalled();
    expect(dispatchLogRepo.countByStatusSince).not.toHaveBeenCalled();
    expect(httpDispatcher.dispatch).not.toHaveBeenCalled();
  });
});
