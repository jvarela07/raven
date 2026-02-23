import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from './schema/index.js';
import type { Logger } from '../../shared/logger/index.js';

export type Database = PostgresJsDatabase<typeof schema>;

export type TransactionContext = Parameters<Parameters<Database['transaction']>[0]>[0];

export type DbClient = Database | TransactionContext;

export interface PoolConfig {
  readonly maxConnections?: number;
  readonly idleTimeoutSeconds?: number;
  readonly connectTimeoutSeconds?: number;
}

export interface DatabaseConnection {
  readonly db: Database;
  readonly close: () => Promise<void>;
  readonly checkHealth: () => Promise<boolean>;
}

export function createDatabaseConnection(
  databaseUrl: string,
  logger: Logger,
  poolConfig?: PoolConfig,
): DatabaseConnection {
  const max = poolConfig?.maxConnections ?? 20;
  const idleTimeout = poolConfig?.idleTimeoutSeconds ?? 30;
  const connectTimeout = poolConfig?.connectTimeoutSeconds ?? 10;

  const client = postgres(databaseUrl, {
    max,
    idle_timeout: idleTimeout,
    connect_timeout: connectTimeout,
    onnotice: () => {},
    onclose: (connId) => {
      logger.debug('Database connection closed', { connectionId: connId });
    },
  });

  const db = drizzle(client, { schema });

  logger.info('Database connection pool created', { maxConnections: max, idleTimeout, connectTimeout });

  return {
    db,
    close: async () => {
      logger.info('Closing database connection pool');
      await client.end();
    },
    checkHealth: async () => {
      try {
        await Promise.race([
          client`SELECT 1`,
          new Promise<never>((_, reject) => {
            setTimeout(() => { reject(new Error('Health check timeout')); }, 5000);
          }),
        ]);
        return true;
      } catch {
        logger.warn('Database health check failed');
        return false;
      }
    },
  };
}
