import { loadConfig } from './config/index.js';
import { createLogger } from './shared/logger/index.js';
import { createDatabaseConnection } from './infrastructure/persistence/index.js';
import {
  PostgresImapAccountRepository,
  PostgresChildEmailRepository,
  PostgresIngestedEmailRepository,
  PostgresRoutingRuleRepository,
  PostgresDispatchLogRepository,
  PostgresCategoryRepository,
  PostgresExternalEntityRepository,
  PostgresAuditLogRepository,
  PostgresAdminUserRepository,
  PostgresAdminSessionRepository,
} from './infrastructure/persistence/index.js';
import { AesEncryptionService, HmacApiKeyHashService, BcryptPasswordHashService } from './infrastructure/encryption/index.js';
import { InProcessEventBus } from './infrastructure/event-bus/in-process-event-bus.js';
import { ImapflowClientFactory, MailparserEmailParser } from './infrastructure/imap/index.js';
import { HandlebarsTemplateRenderer } from './infrastructure/template/index.js';
import { FetchHttpDispatcher, InMemoryCircuitBreakerRegistry } from './infrastructure/http-client/index.js';
import { PrometheusMetricsCollector } from './infrastructure/metrics/index.js';
import {
  EmailIngestionService,
  ImapConnectionManager,
  RoutingRuleEvaluationService,
  CategoryService,
  ExternalEntityService,
  ScopedEmailAccessService,
  EmailRetentionService,
  SchedulerService,
  AlertingService,
  AdminUserService,
} from './application/services/index.js';
import { AccessResolver } from './domain/services/index.js';
import { createServer } from './api/index.js';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger({
    level: config.logLevel,
    service: 'raven',
  });

  logger.info('Raven starting up', {
    environment: config.nodeEnv,
    port: config.port,
  });

  // --- Infrastructure: Database ---
  const { db, close: closeDb, checkHealth: dbCheckHealth } = createDatabaseConnection(
    config.database.url,
    logger,
    {
      maxConnections: config.database.maxConnections,
      idleTimeoutSeconds: config.database.idleTimeoutSeconds,
      connectTimeoutSeconds: config.database.connectTimeoutSeconds,
    },
  );
  const databaseHealthCheck = { isHealthy: dbCheckHealth };

  // --- Infrastructure: Encryption ---
  const encryptionService = new AesEncryptionService(config.encryption.key);

  // --- Infrastructure: Repositories ---
  const imapAccountRepo = new PostgresImapAccountRepository(db, logger);
  const childEmailRepo = new PostgresChildEmailRepository(db, logger);
  const ingestedEmailRepo = new PostgresIngestedEmailRepository(db, logger);
  const routingRuleRepo = new PostgresRoutingRuleRepository(db, logger);
  const dispatchLogRepo = new PostgresDispatchLogRepository(db, logger);
  const categoryRepo = new PostgresCategoryRepository(db, logger);
  const externalEntityRepo = new PostgresExternalEntityRepository(db, logger);
  const auditLogRepo = new PostgresAuditLogRepository(db, logger);
  const adminUserRepo = new PostgresAdminUserRepository(db, logger);
  const adminSessionRepo = new PostgresAdminSessionRepository(db, logger);

  // --- Infrastructure: Event Bus ---
  const eventBus = new InProcessEventBus(logger);

  // --- Infrastructure: IMAP ---
  const imapClientFactory = new ImapflowClientFactory(logger);
  const emailParser = new MailparserEmailParser(logger);

  // --- Infrastructure: Template, HTTP & Metrics ---
  const templateRenderer = new HandlebarsTemplateRenderer();
  const httpDispatcher = new FetchHttpDispatcher(logger);
  const metricsCollector = new PrometheusMetricsCollector();

  // --- Application Services ---
  const emailIngestionService = new EmailIngestionService(
    imapClientFactory,
    emailParser,
    encryptionService,
    imapAccountRepo,
    childEmailRepo,
    ingestedEmailRepo,
    eventBus,
    metricsCollector,
    logger,
    config.ingestion.batchSize,
  );

  const connectionManager = new ImapConnectionManager(
    emailIngestionService,
    imapAccountRepo,
    imapClientFactory,
    encryptionService,
    {
      baseDelayMs: 5_000,
      maxDelayMs: 300_000,
      multiplier: 2,
      alertThreshold: 5,
    },
    metricsCollector,
    logger,
  );

  // --- Infrastructure: Circuit Breaker ---
  const circuitBreakerRegistry = new InMemoryCircuitBreakerRegistry({
    failureThreshold: 5,
    resetTimeoutMs: 30_000,
  });

  // --- Application Services: Routing Rules ---
  const routingRuleEvaluationService = new RoutingRuleEvaluationService(
    routingRuleRepo,
    ingestedEmailRepo,
    dispatchLogRepo,
    categoryRepo,
    templateRenderer,
    httpDispatcher,
    eventBus,
    metricsCollector,
    circuitBreakerRegistry,
    logger,
  );
  routingRuleEvaluationService.initialize();

  // --- Infrastructure: API Key Hashing & Password Hashing ---
  const apiKeyHashService = new HmacApiKeyHashService(config.apiKeySalt);
  const passwordHashService = new BcryptPasswordHashService();

  // --- Application Services: Admin User Management ---
  const adminUserService = new AdminUserService(
    adminUserRepo,
    adminSessionRepo,
    auditLogRepo,
    passwordHashService,
    apiKeyHashService,
    config.session,
    logger,
  );

  // Seed default admin if configured and no users exist
  if (config.adminSeed.password) {
    await adminUserService.ensureDefaultAdminExists(
      config.adminSeed.username,
      config.adminSeed.password,
    );
  }

  // --- Domain Services ---
  const accessResolver = new AccessResolver(categoryRepo, externalEntityRepo);

  // --- Application Services: Category & Access Control ---
  const categoryService = new CategoryService(categoryRepo, childEmailRepo, logger);

  const externalEntityService = new ExternalEntityService(
    externalEntityRepo,
    categoryRepo,
    auditLogRepo,
    apiKeyHashService,
    eventBus,
    logger,
  );

  const scopedEmailAccessService = new ScopedEmailAccessService(
    accessResolver,
    categoryRepo,
    externalEntityRepo,
    childEmailRepo,
    ingestedEmailRepo,
    logger,
  );

  // --- Application Services: Retention & Scheduler ---
  const emailRetentionService = new EmailRetentionService(
    ingestedEmailRepo,
    imapAccountRepo,
    { globalTtlDays: config.retention.globalTtlDays },
    logger,
  );

  const scheduler = new SchedulerService(logger);
  scheduler.register({
    name: 'email-retention-purge',
    intervalMs: config.retention.purgeIntervalMs,
    handler: () => emailRetentionService.purgeExpiredEmails().then(() => undefined),
  });

  // --- Scheduled Task: Session Purge ---
  scheduler.register({
    name: 'admin-session-purge',
    intervalMs: config.session.purgeIntervalMs,
    handler: () => adminUserService.purgeExpiredSessions().then(() => undefined),
  });

  // --- Application Services: Alerting ---
  const alertingService = new AlertingService(
    imapAccountRepo,
    dispatchLogRepo,
    httpDispatcher,
    config.alerting,
    logger,
  );
  alertingService.initialize(eventBus);

  if (config.alerting.enabled) {
    scheduler.register({
      name: 'alerting-check',
      intervalMs: config.alerting.checkIntervalMs,
      handler: () => alertingService.checkAlerts(),
    });
  }

  // --- HTTP Server ---
  const server = await createServer({
    categoryService,
    externalEntityService,
    scopedEmailAccessService,
    emailIngestionService,
    connectionManager,
    adminUserService,
    emailRetentionService,
    imapAccountRepository: imapAccountRepo,
    childEmailRepository: childEmailRepo,
    ingestedEmailRepository: ingestedEmailRepo,
    routingRuleRepository: routingRuleRepo,
    dispatchLogRepository: dispatchLogRepo,
    auditLogRepository: auditLogRepo,
    externalEntityRepository: externalEntityRepo,
    categoryRepository: categoryRepo,
    apiKeyHashService,
    encryptionService,
    imapClientFactory,
    metricsCollector,
    databaseHealthCheck,
    config,
    logger,
  });

  // --- Start IMAP polling ---
  await connectionManager.startAll();

  // --- Start HTTP server ---
  await server.listen({ port: config.port, host: '0.0.0.0' });
  logger.info('Raven HTTP server listening', { port: config.port });

  logger.info('Raven is ready to send ravens');

  let isShuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
      logger.warn('Forced shutdown requested, exiting immediately');
      process.exit(1);
    }
    isShuttingDown = true;

    logger.info('Graceful shutdown initiated', { signal });

    const shutdownTimeoutMs = 30_000;
    const shutdownTimer = setTimeout(() => {
      logger.error('Shutdown timed out, forcing exit');
      process.exit(1);
    }, shutdownTimeoutMs);
    shutdownTimer.unref();

    try {
      // 1. Stop accepting new HTTP requests (drain existing)
      logger.info('Stopping HTTP server...');
      await server.close();
      logger.info('HTTP server stopped');

      // 2. Stop all IMAP pollers (signal abort, let current cycle finish)
      logger.info('Stopping IMAP pollers...');
      connectionManager.stopAll();

      // 3. Wait for in-flight dispatches to drain
      logger.info('Waiting for in-flight dispatches to drain...');
      await routingRuleEvaluationService.waitForDrain(5_000);
      logger.info('In-flight dispatches drained');

      // 4. Stop scheduled tasks
      logger.info('Stopping scheduled tasks...');
      scheduler.stopAll();
      logger.info('Scheduled tasks stopped');

      // 5. Close database connection pool
      logger.info('Closing database connection pool...');
      await closeDb();
      logger.info('Database connection pool closed');

      logger.info('Graceful shutdown completed');
      clearTimeout(shutdownTimer);
      process.exit(0);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.error('Error during shutdown', { error: message });
      clearTimeout(shutdownTimer);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Fatal startup error: ${message}\n`);
  process.exit(1);
});
