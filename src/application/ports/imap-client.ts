import type { ImapConnectionConfig } from '../../domain/value-objects/index.js';
import type { Result } from '../../shared/result/index.js';
import type { ImapConnectionError } from '../../shared/errors/index.js';

export interface RawImapMessage {
  readonly uid: number;
  readonly messageId: string;
  readonly source: Buffer;
}

export interface ImapClient {
  connect(config: ImapConnectionConfig, decryptedPassword: string): Promise<Result<void, ImapConnectionError>>;
  disconnect(): Promise<void>;
  fetchUnseenMessages(): Promise<ReadonlyArray<RawImapMessage>>;
  fetchAllMessages(): Promise<ReadonlyArray<RawImapMessage>>;
  deleteMessage(uid: number): Promise<void>;
  testConnection(config: ImapConnectionConfig, decryptedPassword: string): Promise<Result<void, ImapConnectionError>>;
}

export interface ImapClientFactory {
  create(): ImapClient;
}
