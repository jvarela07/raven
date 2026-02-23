import type { ImapAccountId } from '../../shared/types/index.js';
import type { ImapConnectionConfig } from '../value-objects/index.js';

export const ConnectionState = {
  CONNECTED: 'CONNECTED',
  DISCONNECTED: 'DISCONNECTED',
  ERROR: 'ERROR',
} as const;

export type ConnectionState = (typeof ConnectionState)[keyof typeof ConnectionState];

export interface ImapAccountHealth {
  readonly connectionState: ConnectionState;
  readonly lastSuccessfulPoll: Date | null;
  readonly consecutiveErrors: number;
  readonly lastError: string | null;
}

export interface ImapAccount {
  readonly id: ImapAccountId;
  readonly name: string;
  readonly connectionConfig: ImapConnectionConfig;
  readonly health: ImapAccountHealth;
  readonly retentionTtlDays: number | null;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateImapAccountInput {
  readonly name: string;
  readonly connectionConfig: ImapConnectionConfig;
  readonly retentionTtlDays?: number | null;
}

export interface UpdateImapAccountInput {
  readonly name?: string;
  readonly connectionConfig?: Partial<ImapConnectionConfig>;
  readonly retentionTtlDays?: number | null;
  readonly isActive?: boolean;
}
