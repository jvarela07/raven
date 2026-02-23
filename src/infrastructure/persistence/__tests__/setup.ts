import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDatabaseConnection, type DatabaseConnection } from '../db.js';
import { createLogger } from '../../../shared/logger/index.js';
import {
  ruleDispatchLogs,
  ingestedEmails,
  childEmailCategories,
  categoryEntityAccess,
  childEmails,
  routingRules,
  categories,
  externalEntities,
  imapAccounts,
  auditLogs,
} from '../schema/index.js';

let dbConnection: DatabaseConnection | null = null;
let containerCleanup: (() => Promise<void>) | null = null;

async function tryTestcontainers(): Promise<string> {
  const { PostgreSqlContainer } = await import('@testcontainers/postgresql');
  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('raven_test')
    .withUsername('raven')
    .withPassword('raven')
    .start();

  containerCleanup = async () => {
    await container.stop();
  };

  return container.getConnectionUri();
}

function getDirectConnectionUrl(): string | undefined {
  return (
    process.env['TEST_DATABASE_URL'] ??
    process.env['DATABASE_URL']
  );
}

export async function setupTestDatabase(): Promise<DatabaseConnection> {
  if (dbConnection) return dbConnection;

  let connectionUrl: string;

  // Try direct connection first (faster), then testcontainers
  const directUrl = getDirectConnectionUrl();
  if (directUrl) {
    connectionUrl = directUrl;
  } else {
    try {
      connectionUrl = await tryTestcontainers();
    } catch {
      throw new Error(
        'No database available for integration tests. ' +
          'Set TEST_DATABASE_URL or DATABASE_URL env var, or ensure Docker is running for testcontainers.',
      );
    }
  }

  const logger = createLogger({ level: 'error', service: 'test' });
  dbConnection = createDatabaseConnection(connectionUrl, logger);

  await migrate(dbConnection.db, {
    migrationsFolder: './src/infrastructure/persistence/migrations',
  });

  return dbConnection;
}

export async function teardownTestDatabase(): Promise<void> {
  if (dbConnection) {
    await dbConnection.close();
    dbConnection = null;
  }
  if (containerCleanup) {
    await containerCleanup();
    containerCleanup = null;
  }
}

export function getTestDb(): DatabaseConnection {
  if (!dbConnection) throw new Error('Test database not initialized. Call setupTestDatabase first.');
  return dbConnection;
}

export async function cleanDatabase(): Promise<void> {
  if (!dbConnection) return;
  const { db } = dbConnection;
  await db.delete(auditLogs);
  await db.delete(ruleDispatchLogs);
  await db.delete(ingestedEmails);
  await db.delete(childEmailCategories);
  await db.delete(categoryEntityAccess);
  await db.delete(routingRules);
  await db.delete(childEmails);
  await db.delete(categories);
  await db.delete(externalEntities);
  await db.delete(imapAccounts);
}
