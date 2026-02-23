import type { FastifyRequest, FastifyReply } from 'fastify';
import type { ExternalEntityRepository } from '../../domain/repositories/index.js';
import type { ApiKeyHashService } from '../../application/ports/index.js';

export function createEntityAuth(
  externalEntityRepository: ExternalEntityRepository,
  apiKeyHashService: ApiKeyHashService,
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  return async (request, reply) => {
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      await reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid Authorization header',
        },
      });
      return;
    }

    const token = authHeader.slice(7);
    const hash = apiKeyHashService.hashApiKey(token);

    const entity = await externalEntityRepository.findByApiKeyHash(hash);

    if (!entity) {
      await reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid API key',
        },
      });
      return;
    }

    if (!entity.isActive) {
      await reply.status(403).send({
        error: {
          code: 'FORBIDDEN',
          message: 'Entity is inactive',
        },
      });
      return;
    }

    request.authContext = { type: 'entity', entity };
  };
}
