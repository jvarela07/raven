import { loadConfig } from './config/index.js';
import { createLogger } from './shared/logger/index.js';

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

  // TODO: Initialize infrastructure (DB, event bus, IMAP pollers)
  // TODO: Wire up application services via DI
  // TODO: Start Fastify HTTP server
  // TODO: Start IMAP polling workers

  logger.info('Raven is ready to send ravens');

  const shutdown = async (): Promise<void> => {
    logger.info('Shutting down gracefully...');
    // TODO: Stop pollers, close DB connections, stop HTTP server
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown());
  process.on('SIGINT', () => void shutdown());
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Fatal startup error: ${message}\n`);
  process.exit(1);
});
