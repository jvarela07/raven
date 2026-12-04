import type { FastifyInstance, FastifyPluginOptions, preHandlerAsyncHookHandler } from 'fastify';
import type { ServerDependencies } from '../server.js';

const startTime = Date.now();

export function healthRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies; adminAuth?: preHandlerAsyncHookHandler },
  done: (err?: Error) => void,
): void {
  const { deps, adminAuth } = opts;

  app.get('/health', {
    schema: { tags: ['Health'], description: 'Basic health check' },
    config: { rateLimit: { max: 500, timeWindow: '1 minute' } },
  }, async (_request, reply) => {
    return reply.send({
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
        activePollers: deps.connectionManager.getActivePollerCount(),
        uptime: Math.floor((Date.now() - startTime) / 1000),
      },
    });
  });

  app.get('/health/ready', {
    schema: { tags: ['Health'], description: 'Readiness check' },
    config: { rateLimit: { max: 500, timeWindow: '1 minute' } },
  }, async (_request, reply) => {
    const dbHealthy = await deps.databaseHealthCheck.isHealthy();
    const hasActivePollers = deps.connectionManager.getActivePollerCount() > 0;
    const ready = dbHealthy && hasActivePollers;

    const statusCode = ready ? 200 : 503;
    return reply.status(statusCode).send({
      data: {
        ready,
        checks: {
          database: dbHealthy ? 'ok' : 'failed',
          pollers: hasActivePollers ? 'ok' : 'none_active',
        },
      },
    });
  });

  if (adminAuth) {
    app.get('/health/detailed', {
      schema: { tags: ['Health'], description: 'Detailed system health (admin only)' },
      preHandler: [adminAuth],
    }, async (_request, reply) => {
      const accounts = await deps.imapAccountRepository.findAll();
      const dbHealthy = await deps.databaseHealthCheck.isHealthy();

      const accountStatuses = accounts.map((a) => ({
        id: a.id,
        name: a.name,
        connectionState: a.health.connectionState,
        lastSuccessfulPoll: a.health.lastSuccessfulPoll?.toISOString() ?? null,
        consecutiveErrors: a.health.consecutiveErrors,
        lastError: a.health.lastError,
        isPolling: deps.connectionManager.isPolling(a.id),
      }));

      return reply.send({
        data: {
          status: 'ok',
          timestamp: new Date().toISOString(),
          uptime: Math.floor((Date.now() - startTime) / 1000),
          database: dbHealthy ? 'ok' : 'degraded',
          activePollers: deps.connectionManager.getActivePollerCount(),
          imapAccounts: accountStatuses,
        },
      });
    });
  }

  done();
}
