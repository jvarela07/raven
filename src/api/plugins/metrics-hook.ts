import type { FastifyInstance } from 'fastify';
import type { MetricsCollector } from '../../application/ports/metrics-collector.js';

export function registerMetricsHook(app: FastifyInstance, metricsCollector: MetricsCollector): void {
  app.addHook('onResponse', (request, reply, done) => {
    const route = request.routeOptions?.url ?? request.url;
    const method = request.method;
    const statusCode = reply.statusCode;
    const durationMs = reply.elapsedTime;

    metricsCollector.observeApiRequestLatency(route, method, statusCode, durationMs);
    done();
  });
}
