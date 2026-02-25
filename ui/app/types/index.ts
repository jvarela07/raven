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
export type { BulkAssignInput, BulkAssignResult } from './child-emails';
export type {
  CreateCategoryInput,
  UpdateCategoryInput,
  CategoryMembersInput,
  CategoryMembersResult,
} from './categories';
export type {
  RoutingRuleDto,
  MatchCondition,
  MatchCriteria,
  TargetEndpoint,
  CreateRoutingRuleInput,
  UpdateRoutingRuleInput,
  TestRuleInput,
  TestRuleResult,
  DispatchLogDto,
} from './routing-rules';
export { MatchField, MatchType, MatchOperator, HttpMethod, DispatchStatus } from './routing-rules';
export type {
  ExternalEntityDto,
  CategoryEntityAccessDto,
  CreateExternalEntityInput,
  CreateExternalEntityResult,
  UpdateExternalEntityInput,
  CategoryAccessRow,
} from './external-entities';
export { AccessStatus } from './external-entities';
export type {
  HealthBasicDto,
  HealthReadyDto,
  ImapAccountHealthDto,
  HealthDetailedDto,
  AccountPurgeResultDto,
  PurgeResultDto,
} from './health';
export type {
  AdminUserDto,
  CreateAdminUserInput,
  UpdateAdminUserInput,
  ChangePasswordInput,
} from './admin-users';
