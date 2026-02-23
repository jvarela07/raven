import type { ImapClientFactory, EmailParser, RawImapMessage } from '../ports/index.js';
import type { EncryptionService } from '../ports/index.js';
import type { ImapAccountRepository } from '../../domain/repositories/index.js';
import type { ChildEmailRepository } from '../../domain/repositories/index.js';
import type { IngestedEmailRepository } from '../../domain/repositories/index.js';
import type { MetricsCollector } from '../ports/index.js';
import type { EventBus } from '../../domain/events/index.js';
import { createEmailIngestedEvent } from '../../domain/events/index.js';
import type { ImapAccount, CreateIngestedEmailInput } from '../../domain/entities/index.js';
import { FetchStrategy, EmailAddress } from '../../domain/value-objects/index.js';
import type { ImapAccountId, CorrelationId } from '../../shared/types/index.js';
import { ImapAccountNotFoundError, ImapConnectionError } from '../../shared/errors/index.js';
import { success, failure } from '../../shared/result/index.js';
import type { Result } from '../../shared/result/index.js';
import type { Logger } from '../../shared/logger/index.js';

export interface IngestionResult {
  readonly accountId: ImapAccountId;
  readonly totalFetched: number;
  readonly successCount: number;
  readonly failureCount: number;
  readonly duplicateCount: number;
  readonly errors: ReadonlyArray<{ messageId: string; error: string }>;
}

export class EmailIngestionService {
  private readonly logger: Logger;
  private readonly batchSize: number;

  constructor(
    private readonly imapClientFactory: ImapClientFactory,
    private readonly emailParser: EmailParser,
    private readonly encryptionService: EncryptionService,
    private readonly imapAccountRepository: ImapAccountRepository,
    private readonly childEmailRepository: ChildEmailRepository,
    private readonly ingestedEmailRepository: IngestedEmailRepository,
    private readonly eventBus: EventBus,
    private readonly metricsCollector: MetricsCollector,
    logger: Logger,
    batchSize = 100,
  ) {
    this.logger = logger.child({ service: 'EmailIngestionService' });
    this.batchSize = batchSize;
  }

  async ingestFromAccount(
    accountId: ImapAccountId,
    correlationId: CorrelationId,
  ): Promise<Result<IngestionResult, ImapConnectionError>> {
    const account = await this.imapAccountRepository.findById(accountId);
    if (!account) {
      throw new ImapAccountNotFoundError(accountId);
    }

    const decryptedPassword = this.encryptionService.decrypt(
      account.connectionConfig.encryptedPassword,
    );

    const client = this.imapClientFactory.create();

    try {
      const connectResult = await client.connect(account.connectionConfig, decryptedPassword);
      if (!connectResult.ok) {
        this.logger.error('Failed to connect to IMAP', {
          accountId,
          correlationId,
          error: connectResult.error.message,
        });
        return failure(connectResult.error);
      }

      this.logger.info('Starting ingestion cycle', { accountId, correlationId });

      const allMessages =
        account.connectionConfig.fetchStrategy === FetchStrategy.ALL
          ? await client.fetchAllMessages()
          : await client.fetchUnseenMessages();

      const rawMessages = allMessages.slice(0, this.batchSize);
      if (allMessages.length > this.batchSize) {
        this.logger.warn('Batch size limit reached, remaining messages deferred to next cycle', {
          accountId,
          correlationId,
          totalAvailable: allMessages.length,
          batchSize: this.batchSize,
        });
      }

      const errors: Array<{ messageId: string; error: string }> = [];
      let successCount = 0;
      let duplicateCount = 0;

      for (const rawMessage of rawMessages) {
        try {
          const processed = await this.processOneMessage(
            rawMessage,
            account,
            client,
            correlationId,
          );
          if (processed === 'ingested') {
            successCount++;
          } else {
            duplicateCount++;
          }
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          this.logger.error('Failed to process individual message', {
            messageId: rawMessage.messageId,
            accountId,
            correlationId,
            error: errorMessage,
          });
          errors.push({ messageId: rawMessage.messageId, error: errorMessage });
        }
      }

      const result: IngestionResult = {
        accountId,
        totalFetched: rawMessages.length,
        successCount,
        failureCount: errors.length,
        duplicateCount,
        errors,
      };

      this.logger.info('Ingestion cycle completed', {
        accountId,
        correlationId,
        totalFetched: result.totalFetched,
        successCount: result.successCount,
        duplicateCount: result.duplicateCount,
        failureCount: result.failureCount,
      });

      return success(result);
    } finally {
      await client.disconnect();
    }
  }

  private async processOneMessage(
    rawMessage: RawImapMessage,
    account: ImapAccount,
    client: { deleteMessage(uid: number): Promise<void> },
    correlationId: CorrelationId,
  ): Promise<'ingested' | 'duplicate'> {
    const parseResult = await this.emailParser.parse(rawMessage.source);
    if (!parseResult.ok) {
      throw parseResult.error;
    }

    const parsed = parseResult.value;

    // Resolve recipient: prefer originalRecipients (forwarded), fall back to recipients
    const recipientAddress =
      (parsed.originalRecipients.length > 0
        ? parsed.originalRecipients[0]
        : parsed.recipients[0]) ?? '';

    let childEmailAddress: EmailAddress;
    try {
      childEmailAddress = EmailAddress.create(recipientAddress);
    } catch {
      // If recipient address is invalid, use the sender as fallback
      childEmailAddress = EmailAddress.create(parsed.sender || `unknown-${Date.now()}@raven.local`);
    }

    const childEmail = await this.childEmailRepository.findOrCreateByAddress(
      childEmailAddress,
      account.id,
    );

    // Deduplicate on Message-ID
    const existing = await this.ingestedEmailRepository.findByMessageId(parsed.messageId);
    if (existing) {
      this.logger.debug('Duplicate email skipped', {
        messageId: parsed.messageId,
        accountId: account.id,
        correlationId,
      });
      return 'duplicate';
    }

    const input: CreateIngestedEmailInput = {
      imapAccountId: account.id,
      childEmailId: childEmail.id,
      messageId: parsed.messageId,
      subject: parsed.subject,
      sender: parsed.sender,
      recipients: [...parsed.recipients],
      dateReceived: parsed.dateReceived,
      bodyText: parsed.bodyText,
      bodyHtml: parsed.bodyHtml,
      attachmentsRef: parsed.attachments.map((a) => a.filename),
      headers: { ...parsed.headers },
      rawSource: rawMessage.source.toString('base64'),
    };

    const ingestedEmail = await this.ingestedEmailRepository.create(input);
    this.metricsCollector.incrementEmailsIngested(account.id);

    await this.eventBus.publish(
      createEmailIngestedEvent(
        ingestedEmail.id,
        account.id,
        childEmail.id,
        parsed.messageId,
        correlationId,
      ),
    );

    // Only delete from IMAP after successful persist and event publish
    await client.deleteMessage(rawMessage.uid);

    this.logger.debug('Email ingested successfully', {
      messageId: parsed.messageId,
      emailId: ingestedEmail.id,
      childEmailId: childEmail.id,
      accountId: account.id,
      correlationId,
    });

    return 'ingested';
  }
}
