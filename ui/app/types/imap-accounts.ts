// --- Value objects (as const, not TS enums) ---

export const PollingStrategy = {
  INTERVAL: 'INTERVAL',
  IDLE: 'IDLE',
} as const;
export type PollingStrategy = (typeof PollingStrategy)[keyof typeof PollingStrategy];

export const FetchStrategy = {
  UNSEEN: 'UNSEEN',
  ALL: 'ALL',
} as const;
export type FetchStrategy = (typeof FetchStrategy)[keyof typeof FetchStrategy];

export const ConnectionState = {
  CONNECTED: 'CONNECTED',
  DISCONNECTED: 'DISCONNECTED',
  ERROR: 'ERROR',
} as const;
export type ConnectionState = (typeof ConnectionState)[keyof typeof ConnectionState];

// --- DTO shape (matches backend response exactly) ---

export interface ImapAccountConnectionConfig {
  readonly host: string;
  readonly port: number;
  readonly tls: boolean;
  readonly username: string;
  readonly pollingStrategy: PollingStrategy;
  readonly pollingIntervalMs: number;
  readonly fetchStrategy: FetchStrategy;
}

export interface ImapAccountHealth {
  readonly connectionState: ConnectionState;
  readonly lastSuccessfulPoll: string | null;
  readonly consecutiveErrors: number;
  readonly lastError: string | null;
}

export interface ImapAccountDto {
  readonly id: string;
  readonly name: string;
  readonly connectionConfig: ImapAccountConnectionConfig;
  readonly health: ImapAccountHealth;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

// --- Create request body ---

export interface CreateImapAccountInput {
  name: string;
  connectionConfig: {
    host: string;
    port: number;
    tls?: boolean;
    username: string;
    password: string;
    pollingStrategy?: PollingStrategy;
    pollingIntervalMs?: number;
    fetchStrategy?: FetchStrategy;
  };
}

// --- Update request body (all fields optional) ---

export interface UpdateImapAccountInput {
  name?: string;
  connectionConfig?: {
    host?: string;
    port?: number;
    tls?: boolean;
    username?: string;
    password?: string;
    pollingStrategy?: PollingStrategy;
    pollingIntervalMs?: number;
    fetchStrategy?: FetchStrategy;
  };
  isActive?: boolean;
}

// --- Test connection response ---

export interface TestConnectionResult {
  success: boolean;
  error?: string;
}
