import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../schemas/common.js';
import {
  createExternalEntitySchema,
  updateExternalEntitySchema,
  setCategoryAccessSchema,
  setCategoryAccessParamsSchema,
} from '../schemas/external-entities.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { toExternalEntityDto, toCategoryEntityAccessDto } from '../dtos/transforms.js';
import {
  createExternalEntityId,
  createCategoryId,
  createCorrelationId,
} from '../../shared/types/index.js';
import type { AccessStatus } from '../../domain/value-objects/index.js';

export function externalEntityRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // POST /api/external-entities
  app.post('/', {
    schema: { tags: ['External Entities'], description: 'Create external entity', body: toJsonSchema(createExternalEntitySchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ body: createExternalEntitySchema })],
  }, async (request, reply) => {
    const body = request.body as { name: string; webhookUrl?: string; contactInfo?: string };
    const result = await deps.externalEntityService.createEntity(body);

    return reply.status(201).send({
      data: {
        entity: toExternalEntityDto(result.entity),
        apiKey: result.plaintextApiKey,
      },
    });
  });

  // GET /api/external-entities
  app.get('/', {
    schema: { tags: ['External Entities'], description: 'List external entities' },
  }, async (_request, reply) => {
    const entities = await deps.externalEntityService.listEntities();
    return reply.send({ data: entities.map(toExternalEntityDto) });
  });

  // GET /api/external-entities/:id
  app.get('/:id', {
    schema: { tags: ['External Entities'], description: 'Get external entity by ID', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const entity = await deps.externalEntityService.getEntity(createExternalEntityId(id));
    return reply.send({ data: toExternalEntityDto(entity) });
  });

  // PUT /api/external-entities/:id
  app.put('/:id', {
    schema: { tags: ['External Entities'], description: 'Update external entity', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(updateExternalEntitySchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema, body: updateExternalEntitySchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { name?: string; webhookUrl?: string | null; contactInfo?: string | null; isActive?: boolean };
    const entity = await deps.externalEntityService.updateEntity(createExternalEntityId(id), {
      name: body.name,
      webhookUrl: body.webhookUrl ?? undefined,
      contactInfo: body.contactInfo ?? undefined,
      isActive: body.isActive,
    });
    return reply.send({ data: toExternalEntityDto(entity) });
  });

  // DELETE /api/external-entities/:id
  app.delete('/:id', {
    schema: { tags: ['External Entities'], description: 'Delete external entity', params: toJsonSchema(uuidParamSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    await deps.externalEntityService.deleteEntity(createExternalEntityId(id));
    return reply.status(204).send();
  });

  // GET /api/external-entities/:id/categories/access
  app.get('/:id/categories/access', {
    schema: { tags: ['External Entities'], description: 'Get category access for entity', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const access = await deps.externalEntityService.getCategoryAccess(createExternalEntityId(id));
    return reply.send({ data: access.map(toCategoryEntityAccessDto) });
  });

  // PUT /api/external-entities/:id/categories/:categoryId/access
  app.put('/:id/categories/:categoryId/access', {
    schema: { tags: ['External Entities'], description: 'Set category access for entity', body: toJsonSchema(setCategoryAccessSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: setCategoryAccessParamsSchema, body: setCategoryAccessSchema })],
  }, async (request, reply) => {
    const { id, categoryId } = request.params as { id: string; categoryId: string };
    const body = request.body as { status: AccessStatus };

    const access = await deps.externalEntityService.setCategoryAccess(
      createExternalEntityId(id),
      createCategoryId(categoryId),
      body.status,
      request.authContext?.type === 'admin' ? request.authContext.username : 'unknown',
      createCorrelationId(request.correlationId),
    );

    return reply.send({ data: toCategoryEntityAccessDto(access) });
  });
}
