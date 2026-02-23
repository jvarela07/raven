import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../schemas/common.js';
import { scopedEmailSearchSchema } from '../schemas/external-scoped.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { toIngestedEmailDto, toChildEmailDto } from '../dtos/transforms.js';
import { createIngestedEmailId, createChildEmailId } from '../../shared/types/index.js';
import type { ExternalEntity } from '../../domain/entities/index.js';

export function externalScopedRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // GET /api/external/emails
  app.get('/emails', {
    schema: { tags: ['External API'], description: 'Search emails (scoped)', querystring: toJsonSchema(scopedEmailSearchSchema), security: [{ bearerAuth: [] }] },
    preHandler: [validate({ querystring: scopedEmailSearchSchema })],
  }, async (request, reply) => {
    const entity = (request.authContext as { type: 'entity'; entity: ExternalEntity }).entity;
    const query = request.query as {
      limit: number;
      offset: number;
      childEmailId?: string;
      dateFrom?: Date;
      dateTo?: Date;
      keyword?: string;
    };

    const result = await deps.scopedEmailAccessService.searchEmails(entity.id, {
      childEmailId: query.childEmailId ? createChildEmailId(query.childEmailId) : undefined,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      keyword: query.keyword,
      limit: query.limit,
      offset: query.offset,
    });

    return reply.send({
      data: result.emails.map(toIngestedEmailDto),
      meta: {
        limit: query.limit,
        offset: query.offset,
        accessibleChildEmailIds: [...result.accessibleChildEmailIds],
      },
    });
  });

  // GET /api/external/emails/:id
  app.get('/emails/:id', {
    schema: { tags: ['External API'], description: 'Get email by ID (scoped)', params: toJsonSchema(uuidParamSchema), security: [{ bearerAuth: [] }] },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const entity = (request.authContext as { type: 'entity'; entity: ExternalEntity }).entity;
    const { id } = request.params as { id: string };

    const email = await deps.scopedEmailAccessService.getEmail(
      entity.id,
      createIngestedEmailId(id),
    );

    return reply.send({ data: toIngestedEmailDto(email) });
  });

  // GET /api/external/child-emails
  app.get('/child-emails', {
    schema: { tags: ['External API'], description: 'List accessible child emails', security: [{ bearerAuth: [] }] },
  }, async (request, reply) => {
    const entity = (request.authContext as { type: 'entity'; entity: ExternalEntity }).entity;

    const childEmails = await deps.scopedEmailAccessService.getAccessibleChildEmails(entity.id);

    return reply.send({ data: childEmails.map(toChildEmailDto) });
  });
}
