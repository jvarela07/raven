// Health check responses

export interface HealthBasicDto {
  readonly status: string;
  readonly timestamp: string;
  readonly activePollers: number;
  readonly uptime: number;
}

export interface HealthReadyDto {
  readonly ready: boolean;
  readonly checks: {
    readonly database: string;
    readonly pollers: string;
  };
}

export interface ImapAccountHealthDto {
  readonly id: string;
  readonly name: string;
  readonly connectionState: string;
  readonly lastSuccessfulPoll: string | null;
  readonly consecutiveErrors: number;
  readonly lastError: string | null;
  readonly isPolling: boolean;
}

export interface HealthDetailedDto {
  readonly status: string;
  readonly timestamp: string;
  readonly uptime: number;
  readonly database: string;
  readonly activePollers: number;
  readonly imapAccounts: ReadonlyArray<ImapAccountHealthDto>;
}

// Purge responses

export interface AccountPurgeResultDto {
  readonly accountId: string;
  readonly accountName: string;
  readonly ttlDays: number;
  readonly deletedCount: number;
}

export interface PurgeResultDto {
  readonly totalDeleted: number;
  readonly accountResults: ReadonlyArray<AccountPurgeResultDto>;
}
