import type { IngestedEmailRepository } from '../../domain/repositories/index.js';
import type { ImapAccountRepository } from '../../domain/repositories/index.js';
import type { Logger } from '../../shared/logger/index.js';

export interface RetentionConfig {
  readonly globalTtlDays: number;
}

export interface AccountPurgeResult {
  readonly accountId: string;
  readonly accountName: string;
  readonly ttlDays: number;
  readonly deletedCount: number;
}

export interface PurgeResult {
  readonly totalDeleted: number;
  readonly accountResults: ReadonlyArray<AccountPurgeResult>;
}

export class EmailRetentionService {
  private readonly logger: Logger;

  constructor(
    private readonly ingestedEmailRepo: IngestedEmailRepository,
    private readonly imapAccountRepo: ImapAccountRepository,
    private readonly retentionConfig: RetentionConfig,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'EmailRetentionService' });
  }

  async purgeExpiredEmails(): Promise<PurgeResult> {
    this.logger.info('Starting email retention purge');

    const accounts = await this.imapAccountRepo.findAll();
    const accountResults: AccountPurgeResult[] = [];
    let totalDeleted = 0;

    for (const account of accounts) {
      const ttlDays = account.retentionTtlDays ?? this.retentionConfig.globalTtlDays;
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - ttlDays);

      const deletedCount = await this.ingestedEmailRepo.deleteExpiredEmails(cutoff, account.id);
      totalDeleted += deletedCount;

      accountResults.push({
        accountId: account.id,
        accountName: account.name,
        ttlDays,
        deletedCount,
      });

      if (deletedCount > 0) {
        this.logger.info('Purged expired emails for account', {
          accountId: account.id,
          accountName: account.name,
          ttlDays,
          deletedCount,
        });
      }
    }

    this.logger.info('Email retention purge completed', { totalDeleted, accountCount: accounts.length });
    return { totalDeleted, accountResults };
  }
}
