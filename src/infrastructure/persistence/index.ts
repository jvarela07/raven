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
} from './repositories/index.js';
