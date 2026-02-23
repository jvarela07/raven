import type { FastifyInstance } from 'fastify';
import type { Logger } from '../../shared/logger/index.js';

export function registerRequestContext(app: FastifyInstance, logger: Logger): void {
  app.addHook('onRequest', (request, reply, done) => {
    const requestId =
      (request.headers['x-request-id'] as string | undefined) ?? crypto.randomUUID();

    request.correlationId = requestId;
    void reply.header('x-request-id', requestId);

    logger.debug('Request started', {
      method: request.method,
      url: request.url,
      correlationId: requestId,
    });

    done();
  });

  app.addHook('onResponse', (request, reply, done) => {
    logger.info('Request completed', {
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      responseTime: reply.elapsedTime,
      correlationId: request.correlationId,
    });

    done();
  });
}
