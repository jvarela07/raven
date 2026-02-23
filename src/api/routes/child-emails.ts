import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../schemas/common.js';
import { childEmailListQuerySchema, bulkAssignSchema } from '../schemas/child-emails.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { toChildEmailDto } from '../dtos/transforms.js';
import {
  createChildEmailId,
  createImapAccountId,
  createCategoryId,
} from '../../shared/types/index.js';
import { ChildEmailNotFoundError } from '../../shared/errors/index.js';

export function childEmailRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // GET /api/child-emails
  app.get('/', {
    schema: { tags: ['Child Emails'], description: 'List child emails', querystring: toJsonSchema(childEmailListQuerySchema) },
    preHandler: [validate({ querystring: childEmailListQuerySchema })],
  }, async (request, reply) => {
    const query = request.query as { limit: number; offset: number; imapAccountId?: string };

    let childEmails;
    if (query.imapAccountId) {
      childEmails = await deps.childEmailRepository.findByImapAccount(
        createImapAccountId(query.imapAccountId),
      );
    } else {
      childEmails = await deps.childEmailRepository.findAll();
    }

    return reply.send({
      data: childEmails.map(toChildEmailDto),
      meta: { limit: query.limit, offset: query.offset },
    });
  });

  // GET /api/child-emails/:id
  app.get('/:id', {
    schema: { tags: ['Child Emails'], description: 'Get child email by ID', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const childEmail = await deps.childEmailRepository.findById(createChildEmailId(id));

    if (!childEmail) {
      throw new ChildEmailNotFoundError(id);
    }

    return reply.send({ data: toChildEmailDto(childEmail) });
  });

  // POST /api/child-emails/bulk-assign
  app.post('/bulk-assign', {
    schema: { tags: ['Child Emails'], description: 'Bulk assign child emails to category', body: toJsonSchema(bulkAssignSchema) },
    preHandler: [validate({ body: bulkAssignSchema })],
  }, async (request, reply) => {
    const body = request.body as { categoryId: string; childEmailIds: string[] };

    await deps.categoryService.addChildEmails(
      createCategoryId(body.categoryId),
      body.childEmailIds.map(createChildEmailId),
    );

    return reply.send({ data: { assigned: body.childEmailIds.length } });
  });
}
