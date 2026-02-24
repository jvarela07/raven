export { createDatabaseConnection } from './db.js';
export type { Database, DbClient, TransactionContext, DatabaseConnection } from './db.js';

export {
  PostgresImapAccountRepository,
  PostgresChildEmailRepository,
  PostgresIngestedEmailRepository,
  PostgresCategoryRepository,
  PostgresExternalEntityRepository,
  PostgresRoutingRuleRepository,
  PostgresDispatchLogRepository,
  PostgresAuditLogRepository,
  PostgresAdminUserRepository,
  PostgresAdminSessionRepository,
} from './repositories/index.js';
