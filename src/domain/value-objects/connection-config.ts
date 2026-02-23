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

export interface ImapConnectionConfig {
  readonly host: string;
  readonly port: number;
  readonly tls: boolean;
  readonly username: string;
  readonly encryptedPassword: string;
  readonly pollingStrategy: PollingStrategy;
  readonly pollingIntervalMs: number;
  readonly fetchStrategy: FetchStrategy;
}
