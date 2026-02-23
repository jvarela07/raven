import { ImapFlow } from 'imapflow';
import type { MailboxLockObject } from 'imapflow';
import type { ImapClient, RawImapMessage } from '../../application/ports/index.js';
import type { ImapConnectionConfig } from '../../domain/value-objects/index.js';
import type { Logger } from '../../shared/logger/index.js';
import { ImapConnectionError } from '../../shared/errors/index.js';
import { success, failure } from '../../shared/result/index.js';
import type { Result } from '../../shared/result/index.js';

export class ImapflowClient implements ImapClient {
  private client: ImapFlow | null = null;
  private lock: MailboxLockObject | null = null;
  private readonly logger: Logger;

  constructor(logger: Logger) {
    this.logger = logger.child({ service: 'ImapflowClient' });
  }

  async connect(
    config: ImapConnectionConfig,
    decryptedPassword: string,
  ): Promise<Result<void, ImapConnectionError>> {
    try {
      this.client = new ImapFlow({
        host: config.host,
        port: config.port,
        secure: config.tls,
        auth: {
          user: config.username,
          pass: decryptedPassword,
        },
        logger: false,
      });

      this.client.on('error', (err: Error) => {
        this.logger.error('IMAP socket error', {
          host: config.host,
          error: err.message,
        });
      });

      await this.client.connect();
      this.lock = await this.client.getMailboxLock('INBOX');

      this.logger.info('IMAP connected and INBOX selected', { host: config.host });
      return success(undefined);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown connection error';
      return failure(
        new ImapConnectionError(config.host, message, error instanceof Error ? error : undefined),
      );
    }
  }

  async disconnect(): Promise<void> {
    if (this.lock) {
      this.lock.release();
      this.lock = null;
    }
    if (this.client) {
      try {
        await this.client.logout();
      } catch {
        // Ignore logout errors during disconnect
      }
      this.client = null;
    }
  }

  async fetchUnseenMessages(): Promise<ReadonlyArray<RawImapMessage>> {
    const client = this.getConnectedClient();
    const messages: RawImapMessage[] = [];

    for await (const msg of client.fetch({ seen: false }, { uid: true, source: true, envelope: true })) {
      if (msg.source) {
        messages.push({
          uid: msg.uid,
          messageId: msg.envelope?.messageId ?? '',
          source: msg.source,
        });
      }
    }

    this.logger.debug('Fetched unseen messages', { count: messages.length });
    return messages;
  }

  async fetchAllMessages(): Promise<ReadonlyArray<RawImapMessage>> {
    const client = this.getConnectedClient();
    const messages: RawImapMessage[] = [];

    for await (const msg of client.fetch('1:*', { uid: true, source: true, envelope: true })) {
      if (msg.source) {
        messages.push({
          uid: msg.uid,
          messageId: msg.envelope?.messageId ?? '',
          source: msg.source,
        });
      }
    }

    this.logger.debug('Fetched all messages', { count: messages.length });
    return messages;
  }

  async deleteMessage(uid: number): Promise<void> {
    const client = this.getConnectedClient();
    await client.messageDelete(uid.toString(), { uid: true });
    this.logger.debug('Deleted message from IMAP', { uid });
  }

  async testConnection(
    config: ImapConnectionConfig,
    decryptedPassword: string,
  ): Promise<Result<void, ImapConnectionError>> {
    let testClient: ImapFlow | null = null;
    try {
      testClient = new ImapFlow({
        host: config.host,
        port: config.port,
        secure: config.tls,
        auth: {
          user: config.username,
          pass: decryptedPassword,
        },
        logger: false,
      });

      await testClient.connect();
      const mailboxes = await testClient.list();
      this.logger.info('IMAP test connection successful', {
        host: config.host,
        mailboxCount: mailboxes.length,
      });
      await testClient.logout();

      return success(undefined);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown connection error';
      return failure(
        new ImapConnectionError(config.host, message, error instanceof Error ? error : undefined),
      );
    } finally {
      if (testClient) {
        try {
          await testClient.logout();
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  }

  private getConnectedClient(): ImapFlow {
    if (!this.client) {
      throw new ImapConnectionError('unknown', 'Not connected to IMAP server');
    }
    return this.client;
  }
}
