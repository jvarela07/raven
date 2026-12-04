import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmailIngestionService } from '../email-ingestion-service.js';
import type { ImapClient, ImapClientFactory, EmailParser, ParsedEmail, RawImapMessage } from '../../ports/index.js';
import type { EncryptionService, MetricsCollector } from '../../ports/index.js';
import type { ImapAccountRepository } from '../../../domain/repositories/index.js';
import type { ChildEmailRepository } from '../../../domain/repositories/index.js';
import type { IngestedEmailRepository } from '../../../domain/repositories/index.js';
import type { EventBus } from '../../../domain/events/index.js';
import type { ImapAccount, IngestedEmail, ChildEmail } from '../../../domain/entities/index.js';
import { EmailAddress, FetchStrategy, PollingStrategy } from '../../../domain/value-objects/index.js';
import {
  createImapAccountId,
  createChildEmailId,
  createIngestedEmailId,
  createCorrelationId,
} from '../../../shared/types/index.js';
import { success, failure } from '../../../shared/result/index.js';
import { ImapConnectionError, EmailParseError } from '../../../shared/errors/index.js';
import type { Logger } from '../../../shared/logger/index.js';

function createMockMetricsCollector(): MetricsCollector {
  return {
    incrementEmailsIngested: vi.fn(),
    incrementCircuitBreakerTrip: vi.fn(),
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

function createMockImapClient(): ImapClient {
  return {
    connect: vi.fn().mockResolvedValue(success(undefined)),
    disconnect: vi.fn().mockResolvedValue(undefined),
    fetchUnseenMessages: vi.fn().mockResolvedValue([]),
    fetchAllMessages: vi.fn().mockResolvedValue([]),
    deleteMessage: vi.fn().mockResolvedValue(undefined),
    testConnection: vi.fn().mockResolvedValue(success(undefined)),
  };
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
      pollingIntervalMs: 60000,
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

function buildMockChildEmail(overrides?: Partial<ChildEmail>): ChildEmail {
  return {
    id: createChildEmailId('child-1'),
    address: EmailAddress.create('child@example.com'),
    displayName: null,
    notes: null,
    imapAccountId: createImapAccountId('acc-1'),
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function buildMockIngestedEmail(overrides?: Partial<IngestedEmail>): IngestedEmail {
  return {
    id: createIngestedEmailId('email-1'),
    imapAccountId: createImapAccountId('acc-1'),
    childEmailId: createChildEmailId('child-1'),
    messageId: '<test-001@example.com>',
    subject: 'Test Subject',
    sender: 'sender@example.com',
    recipients: ['recipient@example.com'],
    dateReceived: new Date(),
    bodyText: 'Hello',
    bodyHtml: null,
    attachmentsRef: [],
    headers: {},
    rawSource: null,
    ingestedAt: new Date(),
    deletedFromImapAt: null,
    ...overrides,
  };
}

function buildRawMessage(overrides?: Partial<RawImapMessage>): RawImapMessage {
  return {
    uid: 1,
    messageId: '<test-001@example.com>',
    source: Buffer.from(
      'From: sender@example.com\r\nTo: recipient@example.com\r\n' +
        'Subject: Test\r\nMessage-ID: <test-001@example.com>\r\n\r\nBody',
    ),
    ...overrides,
  };
}

function buildParsedEmail(overrides?: Partial<ParsedEmail>): ParsedEmail {
  return {
    messageId: '<test-001@example.com>',
    subject: 'Test Subject',
    sender: 'sender@example.com',
    recipients: ['recipient@example.com'],
    dateReceived: new Date(),
    bodyText: 'Body',
    bodyHtml: null,
    attachments: [],
    headers: {},
    originalSender: null,
    originalRecipients: [],
    ...overrides,
  };
}

describe('EmailIngestionService', () => {
  let service: EmailIngestionService;
  let mockClient: ImapClient;
  let mockClientFactory: ImapClientFactory;
  let mockParser: EmailParser;
  let mockEncryption: EncryptionService;
  let mockImapAccountRepo: ImapAccountRepository;
  let mockChildEmailRepo: ChildEmailRepository;
  let mockIngestedEmailRepo: IngestedEmailRepository;
  let mockEventBus: EventBus;
  let mockMetricsCollector: MetricsCollector;
  let logger: Logger;

  const accountId = createImapAccountId('acc-1');
  const correlationId = createCorrelationId('corr-1');

  beforeEach(() => {
    logger = createMockLogger();
    mockClient = createMockImapClient();
    mockClientFactory = { create: vi.fn().mockReturnValue(mockClient) };
    mockParser = { parse: vi.fn().mockResolvedValue(success(buildParsedEmail())) };
    mockEncryption = {
      encrypt: vi.fn().mockReturnValue('encrypted'),
      decrypt: vi.fn().mockReturnValue('decrypted-password'),
    };
    mockImapAccountRepo = {
      findById: vi.fn().mockResolvedValue(buildMockAccount()),
      findAll: vi.fn(),
      findAllActive: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateHealth: vi.fn(),
      delete: vi.fn(),
    };
    mockChildEmailRepo = {
      findById: vi.fn(),
      findByAddress: vi.fn(),
      findAll: vi.fn().mockResolvedValue([]),
      findByImapAccount: vi.fn(),
      findOrCreateByAddress: vi.fn().mockResolvedValue(buildMockChildEmail()),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };
    mockIngestedEmailRepo = {
      findById: vi.fn(),
      findByMessageId: vi.fn().mockResolvedValue(null),
      search: vi.fn(),
      create: vi.fn().mockResolvedValue(buildMockIngestedEmail()),
      markDeletedFromImap: vi.fn(),
      delete: vi.fn(),
      countByChildEmail: vi.fn(),
      deleteExpiredEmails: vi.fn().mockResolvedValue(0),
    };
    mockEventBus = {
      publish: vi.fn().mockResolvedValue(undefined),
      subscribe: vi.fn(),
    };

    mockMetricsCollector = createMockMetricsCollector();

    service = new EmailIngestionService(
      mockClientFactory,
      mockParser,
      mockEncryption,
      mockImapAccountRepo,
      mockChildEmailRepo,
      mockIngestedEmailRepo,
      mockEventBus,
      mockMetricsCollector,
      logger,
    );
  });

  it('should decrypt password before connecting', async () => {
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue([]);

    await service.ingestFromAccount(accountId, correlationId);

    expect(mockEncryption.decrypt).toHaveBeenCalledWith('encrypted-pass');
    expect(mockClient.connect).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'imap.test.com' }),
      'decrypted-password',
    );
  });

  it('should fetch, parse, dedupe, persist, publish, and delete for a single email', async () => {
    const rawMessage = buildRawMessage();
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue([rawMessage]);

    const result = await service.ingestFromAccount(accountId, correlationId);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.totalFetched).toBe(1);
    expect(result.value.successCount).toBe(1);
    expect(result.value.duplicateCount).toBe(0);
    expect(result.value.failureCount).toBe(0);

    expect(mockParser.parse).toHaveBeenCalledWith(rawMessage.source);
    expect(mockIngestedEmailRepo.findByMessageId).toHaveBeenCalledWith('<test-001@example.com>');
    expect(mockIngestedEmailRepo.create).toHaveBeenCalled();
    expect(mockEventBus.publish).toHaveBeenCalled();
    expect(mockClient.deleteMessage).toHaveBeenCalledWith(1);
  });

  it('should handle multiple emails and report counts correctly', async () => {
    const messages = [
      buildRawMessage({ uid: 1, messageId: '<msg-1@test.com>' }),
      buildRawMessage({ uid: 2, messageId: '<msg-2@test.com>' }),
      buildRawMessage({ uid: 3, messageId: '<msg-3@test.com>' }),
    ];
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue(messages);

    vi.mocked(mockParser.parse)
      .mockResolvedValueOnce(success(buildParsedEmail({ messageId: '<msg-1@test.com>' })))
      .mockResolvedValueOnce(success(buildParsedEmail({ messageId: '<msg-2@test.com>' })))
      .mockResolvedValueOnce(success(buildParsedEmail({ messageId: '<msg-3@test.com>' })));

    vi.mocked(mockIngestedEmailRepo.create)
      .mockResolvedValueOnce(buildMockIngestedEmail({ id: createIngestedEmailId('e1') }))
      .mockResolvedValueOnce(buildMockIngestedEmail({ id: createIngestedEmailId('e2') }))
      .mockResolvedValueOnce(buildMockIngestedEmail({ id: createIngestedEmailId('e3') }));

    const result = await service.ingestFromAccount(accountId, correlationId);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.totalFetched).toBe(3);
    expect(result.value.successCount).toBe(3);
    expect(result.value.failureCount).toBe(0);
  });

  it('should skip duplicate emails', async () => {
    const rawMessage = buildRawMessage();
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue([rawMessage]);
    vi.mocked(mockIngestedEmailRepo.findByMessageId).mockResolvedValue(
      buildMockIngestedEmail(),
    );

    const result = await service.ingestFromAccount(accountId, correlationId);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.duplicateCount).toBe(1);
    expect(result.value.successCount).toBe(0);
    expect(mockIngestedEmailRepo.create).not.toHaveBeenCalled();
    expect(mockClient.deleteMessage).not.toHaveBeenCalled();
  });

  it('should continue processing after one email fails to parse', async () => {
    const messages = [
      buildRawMessage({ uid: 1, messageId: '<bad@test.com>' }),
      buildRawMessage({ uid: 2, messageId: '<good@test.com>' }),
    ];
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue(messages);

    vi.mocked(mockParser.parse)
      .mockResolvedValueOnce(failure(new EmailParseError('Bad email')))
      .mockResolvedValueOnce(success(buildParsedEmail({ messageId: '<good@test.com>' })));

    const result = await service.ingestFromAccount(accountId, correlationId);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.successCount).toBe(1);
    expect(result.value.failureCount).toBe(1);
    expect(result.value.errors).toHaveLength(1);
  });

  it('should NOT delete from IMAP if persist fails', async () => {
    const rawMessage = buildRawMessage();
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue([rawMessage]);
    vi.mocked(mockIngestedEmailRepo.create).mockRejectedValue(new Error('DB write failed'));

    const result = await service.ingestFromAccount(accountId, correlationId);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.failureCount).toBe(1);
    expect(mockClient.deleteMessage).not.toHaveBeenCalled();
  });

  it('should return failure Result if IMAP connection fails', async () => {
    const connectionError = new ImapConnectionError('imap.test.com', 'Auth failed');
    vi.mocked(mockClient.connect).mockResolvedValue(failure(connectionError));

    const result = await service.ingestFromAccount(accountId, correlationId);

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.error).toBeInstanceOf(ImapConnectionError);
    expect(result.error.message).toContain('Auth failed');
  });

  it('should use originalRecipients for child email lookup when forwarded', async () => {
    const rawMessage = buildRawMessage();
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue([rawMessage]);
    vi.mocked(mockParser.parse).mockResolvedValue(
      success(
        buildParsedEmail({
          recipients: ['monitor@example.com'],
          originalRecipients: ['original-child@example.com'],
        }),
      ),
    );

    await service.ingestFromAccount(accountId, correlationId);

    expect(mockChildEmailRepo.findOrCreateByAddress).toHaveBeenCalledWith(
      expect.objectContaining({ value: 'original-child@example.com' }),
      accountId,
    );
  });

  it('should use regular recipients when no forwarding detected', async () => {
    const rawMessage = buildRawMessage();
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue([rawMessage]);
    vi.mocked(mockParser.parse).mockResolvedValue(
      success(
        buildParsedEmail({
          recipients: ['direct-recipient@example.com'],
          originalRecipients: [],
        }),
      ),
    );

    await service.ingestFromAccount(accountId, correlationId);

    expect(mockChildEmailRepo.findOrCreateByAddress).toHaveBeenCalledWith(
      expect.objectContaining({ value: 'direct-recipient@example.com' }),
      accountId,
    );
  });

  it('should call disconnect even when processing throws', async () => {
    vi.mocked(mockClient.fetchUnseenMessages).mockRejectedValue(new Error('Fetch crashed'));

    await expect(service.ingestFromAccount(accountId, correlationId)).rejects.toThrow(
      'Fetch crashed',
    );

    expect(mockClient.disconnect).toHaveBeenCalled();
  });

  it('should use ALL fetch for ALL strategy', async () => {
    vi.mocked(mockImapAccountRepo.findById).mockResolvedValue(
      buildMockAccount({
        connectionConfig: {
          host: 'imap.test.com',
          port: 993,
          tls: true,
          username: 'user@test.com',
          encryptedPassword: 'encrypted-pass',
          pollingStrategy: PollingStrategy.INTERVAL,
          pollingIntervalMs: 60000,
          fetchStrategy: FetchStrategy.ALL,
        },
      }),
    );
    vi.mocked(mockClient.fetchAllMessages).mockResolvedValue([]);

    await service.ingestFromAccount(accountId, correlationId);

    expect(mockClient.fetchAllMessages).toHaveBeenCalled();
    expect(mockClient.fetchUnseenMessages).not.toHaveBeenCalled();
  });

  it('should throw ImapAccountNotFoundError if account does not exist', async () => {
    vi.mocked(mockImapAccountRepo.findById).mockResolvedValue(null);

    await expect(service.ingestFromAccount(accountId, correlationId)).rejects.toThrow(
      'IMAP account not found',
    );
  });

  it('should return success with zero counts when no messages found', async () => {
    vi.mocked(mockClient.fetchUnseenMessages).mockResolvedValue([]);

    const result = await service.ingestFromAccount(accountId, correlationId);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value.totalFetched).toBe(0);
    expect(result.value.successCount).toBe(0);
    expect(result.value.duplicateCount).toBe(0);
    expect(result.value.failureCount).toBe(0);
  });
});
