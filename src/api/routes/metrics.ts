import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';

export function metricsRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  app.get('/metrics', {
    schema: { tags: ['Metrics'], description: 'Prometheus metrics' },
  }, async (_request, reply) => {
    const metrics = await deps.metricsCollector.getMetrics();
    return reply
      .header('content-type', deps.metricsCollector.getMetricsContentType())
      .send(metrics);
  });
}
