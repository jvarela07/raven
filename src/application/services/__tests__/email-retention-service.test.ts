import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EmailRetentionService } from '../email-retention-service.js';
import type { IngestedEmailRepository } from '../../../domain/repositories/index.js';
import type { ImapAccountRepository } from '../../../domain/repositories/index.js';
import type { ImapAccount } from '../../../domain/entities/index.js';
import { ConnectionState } from '../../../domain/entities/index.js';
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
      connectionState: ConnectionState.CONNECTED,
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

describe('EmailRetentionService', () => {
  let service: EmailRetentionService;
  let ingestedEmailRepo: IngestedEmailRepository;
  let imapAccountRepo: ImapAccountRepository;
  let logger: Logger;

  beforeEach(() => {
    ingestedEmailRepo = {
      findById: vi.fn(),
      findByMessageId: vi.fn(),
      search: vi.fn(),
      create: vi.fn(),
      markDeletedFromImap: vi.fn(),
      delete: vi.fn(),
      countByChildEmail: vi.fn(),
      deleteExpiredEmails: vi.fn().mockResolvedValue(0),
    };
    imapAccountRepo = {
      findById: vi.fn(),
      findAll: vi.fn().mockResolvedValue([]),
      findAllActive: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updateHealth: vi.fn(),
      delete: vi.fn(),
    };
    logger = createMockLogger();

    service = new EmailRetentionService(
      ingestedEmailRepo,
      imapAccountRepo,
      { globalTtlDays: 90 },
      logger,
    );
  });

  it('should purge emails using global TTL when account has no override', async () => {
    const account = createMockAccount();
    vi.mocked(imapAccountRepo.findAll).mockResolvedValue([account]);
    vi.mocked(ingestedEmailRepo.deleteExpiredEmails).mockResolvedValue(5);

    const result = await service.purgeExpiredEmails();

    expect(ingestedEmailRepo.deleteExpiredEmails).toHaveBeenCalledTimes(1);
    const [olderThan, accountId] = vi.mocked(ingestedEmailRepo.deleteExpiredEmails).mock.calls[0]!;
    expect(accountId).toBe(account.id);
    // Cutoff should be ~90 days ago
    const daysDiff = (Date.now() - olderThan.getTime()) / (1000 * 60 * 60 * 24);
    expect(daysDiff).toBeGreaterThan(89);
    expect(daysDiff).toBeLessThan(91);
    expect(result.totalDeleted).toBe(5);
    expect(result.accountResults).toHaveLength(1);
    expect(result.accountResults[0]!.ttlDays).toBe(90);
    expect(result.accountResults[0]!.deletedCount).toBe(5);
  });

  it('should use per-account TTL override when set', async () => {
    const account = createMockAccount({ retentionTtlDays: 30 });
    vi.mocked(imapAccountRepo.findAll).mockResolvedValue([account]);
    vi.mocked(ingestedEmailRepo.deleteExpiredEmails).mockResolvedValue(10);

    const result = await service.purgeExpiredEmails();

    const [olderThan] = vi.mocked(ingestedEmailRepo.deleteExpiredEmails).mock.calls[0]!;
    const daysDiff = (Date.now() - olderThan.getTime()) / (1000 * 60 * 60 * 24);
    expect(daysDiff).toBeGreaterThan(29);
    expect(daysDiff).toBeLessThan(31);
    expect(result.accountResults[0]!.ttlDays).toBe(30);
    expect(result.totalDeleted).toBe(10);
  });

  it('should aggregate results across multiple accounts', async () => {
    const account1 = createMockAccount({
      id: createImapAccountId('00000000-0000-0000-0000-000000000001'),
      name: 'Account 1',
    });
    const account2 = createMockAccount({
      id: createImapAccountId('00000000-0000-0000-0000-000000000002'),
      name: 'Account 2',
      retentionTtlDays: 7,
    });
    vi.mocked(imapAccountRepo.findAll).mockResolvedValue([account1, account2]);
    vi.mocked(ingestedEmailRepo.deleteExpiredEmails)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(12);

    const result = await service.purgeExpiredEmails();

    expect(result.totalDeleted).toBe(15);
    expect(result.accountResults).toHaveLength(2);
    expect(result.accountResults[0]!.deletedCount).toBe(3);
    expect(result.accountResults[1]!.deletedCount).toBe(12);
  });

  it('should return zero deletions when no accounts exist', async () => {
    vi.mocked(imapAccountRepo.findAll).mockResolvedValue([]);

    const result = await service.purgeExpiredEmails();

    expect(result.totalDeleted).toBe(0);
    expect(result.accountResults).toHaveLength(0);
    expect(ingestedEmailRepo.deleteExpiredEmails).not.toHaveBeenCalled();
  });

  it('should return zero deletions when no emails are expired', async () => {
    const account = createMockAccount();
    vi.mocked(imapAccountRepo.findAll).mockResolvedValue([account]);
    vi.mocked(ingestedEmailRepo.deleteExpiredEmails).mockResolvedValue(0);

    const result = await service.purgeExpiredEmails();

    expect(result.totalDeleted).toBe(0);
    expect(result.accountResults[0]!.deletedCount).toBe(0);
  });
});
