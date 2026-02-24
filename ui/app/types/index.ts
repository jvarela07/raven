export type { ApiResponse, ApiListResponse, ApiError } from './api';
export type { AuthUser } from './auth';
export { AdminRole, hasMinimumRole } from './auth';
export type {
  ImapAccountDto,
  ImapAccountConnectionConfig,
  ImapAccountHealth,
  CreateImapAccountInput,
  UpdateImapAccountInput,
  TestConnectionResult,
} from './imap-accounts';
export { PollingStrategy, FetchStrategy, ConnectionState } from './imap-accounts';
export type {
  IngestedEmailDto,
  EmailSearchFilters,
  ChildEmailDto,
  CategoryDto,
} from './emails';
export { EMAIL_PAGE_SIZES, DATE_PRESETS } from './emails';
export type { EmailPageSize, DatePreset } from './emails';
