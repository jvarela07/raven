import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from './schema/index.js';
import type { Logger } from '../../shared/logger/index.js';

export type Database = PostgresJsDatabase<typeof schema>;

export type TransactionContext = Parameters<Parameters<Database['transaction']>[0]>[0];

export type DbClient = Database | TransactionContext;

export interface DatabaseConnection {
  readonly db: Database;
  readonly close: () => Promise<void>;
}

export function createDatabaseConnection(
  databaseUrl: string,
  logger: Logger,
): DatabaseConnection {
  const client = postgres(databaseUrl, {
    max: 20,
    idle_timeout: 30,
    connect_timeout: 10,
    onnotice: () => {},
  });

  const db = drizzle(client, { schema });

  logger.info('Database connection pool created', { maxConnections: 20 });

  return {
    db,
    close: async () => {
      logger.info('Closing database connection pool');
      await client.end();
    },
  };
}
