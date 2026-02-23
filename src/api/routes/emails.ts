import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../schemas/common.js';
import { emailSearchQuerySchema } from '../schemas/emails.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { toIngestedEmailDto } from '../dtos/transforms.js';
import {
  createIngestedEmailId,
  createChildEmailId,
  createCategoryId,
  createImapAccountId,
} from '../../shared/types/index.js';
import type { EmailSearchCriteria } from '../../domain/repositories/index.js';
import { IngestedEmailNotFoundError } from '../../shared/errors/index.js';

export function emailRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // GET /api/emails
  app.get('/', {
    schema: { tags: ['Emails'], description: 'Search ingested emails', querystring: toJsonSchema(emailSearchQuerySchema) },
    preHandler: [validate({ querystring: emailSearchQuerySchema })],
  }, async (request, reply) => {
    const query = request.query as {
      limit: number;
      offset: number;
      childEmailId?: string;
      categoryId?: string;
      imapAccountId?: string;
      dateFrom?: Date;
      dateTo?: Date;
      keyword?: string;
    };

    // If categoryId provided, resolve to child email IDs
    let resolvedChildEmailIds;
    if (query.categoryId) {
      resolvedChildEmailIds = await deps.categoryRepository.getChildEmailIds(
        createCategoryId(query.categoryId),
      );
    }

    const criteria: EmailSearchCriteria = {
      limit: query.limit,
      offset: query.offset,
      childEmailId: query.childEmailId ? createChildEmailId(query.childEmailId) : undefined,
      imapAccountId: query.imapAccountId ? createImapAccountId(query.imapAccountId) : undefined,
      dateFrom: query.dateFrom,
      dateTo: query.dateTo,
      keyword: query.keyword,
      childEmailIds: resolvedChildEmailIds,
    };

    const emails = await deps.ingestedEmailRepository.search(criteria);

    return reply.send({
      data: emails.map(toIngestedEmailDto),
      meta: { limit: query.limit, offset: query.offset },
    });
  });

  // GET /api/emails/:id
  app.get('/:id', {
    schema: { tags: ['Emails'], description: 'Get email by ID', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const email = await deps.ingestedEmailRepository.findById(createIngestedEmailId(id));

    if (!email) {
      throw new IngestedEmailNotFoundError(id);
    }

    return reply.send({ data: toIngestedEmailDto(email) });
  });
}
