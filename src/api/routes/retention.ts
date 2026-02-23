import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';

export function retentionRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  app.post('/purge', {
    schema: { tags: ['Retention'], description: 'Purge expired emails' },
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  }, async (_request, reply) => {
    const result = await deps.emailRetentionService.purgeExpiredEmails();
    return reply.status(200).send({ data: result });
  });
}
