import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema, paginationSchema } from '../schemas/common.js';
import {
  createRoutingRuleSchema,
  updateRoutingRuleSchema,
  testRoutingRuleSchema,
} from '../schemas/routing-rules.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { toRoutingRuleDto, toDispatchLogDto } from '../dtos/transforms.js';
import {
  createRoutingRuleId,
  createImapAccountId,
  createCategoryId,
  createIngestedEmailId,
  createChildEmailId,
} from '../../shared/types/index.js';
import { RoutingRuleNotFoundError, ValidationError } from '../../shared/errors/index.js';
import { evaluateMatchCriteria } from '../../domain/services/index.js';
import type { IngestedEmail, CreateRoutingRuleInput } from '../../domain/entities/index.js';
import type { MatchCriteria } from '../../domain/value-objects/index.js';

function enforceHttpsUrl(
  config: { security: { enforceTls: boolean } },
  url: string,
): void {
  if (!config.security.enforceTls) return;
  const parsed = new URL(url);
  if (parsed.protocol === 'https:') return;
  if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return;
  throw new ValidationError('Target endpoint URL must use HTTPS', [
    { field: 'targetEndpoint.url', message: 'HTTPS is required for non-localhost URLs' },
  ]);
}

export function routingRuleRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // POST /api/routing-rules
  app.post('/', {
    schema: { tags: ['Routing Rules'], description: 'Create routing rule', body: toJsonSchema(createRoutingRuleSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ body: createRoutingRuleSchema })],
  }, async (request, reply) => {
    const body = request.body as {
      name: string;
      matchCriteria: MatchCriteria;
      payloadTemplate: string;
      targetEndpoint: CreateRoutingRuleInput['targetEndpoint'];
      priority: number;
      scopeImapAccountId?: string;
      scopeCategoryId?: string;
    };

    enforceHttpsUrl(deps.config, body.targetEndpoint.url);

    const input: CreateRoutingRuleInput = {
      name: body.name,
      matchCriteria: body.matchCriteria,
      payloadTemplate: body.payloadTemplate,
      targetEndpoint: body.targetEndpoint,
      priority: body.priority,
      scopeImapAccountId: body.scopeImapAccountId
        ? createImapAccountId(body.scopeImapAccountId)
        : undefined,
      scopeCategoryId: body.scopeCategoryId
        ? createCategoryId(body.scopeCategoryId)
        : undefined,
    };

    const rule = await deps.routingRuleRepository.create(input);
    return reply.status(201).send({ data: toRoutingRuleDto(rule) });
  });

  // GET /api/routing-rules
  app.get('/', {
    schema: { tags: ['Routing Rules'], description: 'List routing rules' },
  }, async (_request, reply) => {
    const rules = await deps.routingRuleRepository.findAll();
    return reply.send({ data: rules.map(toRoutingRuleDto) });
  });

  // GET /api/routing-rules/:id
  app.get('/:id', {
    schema: { tags: ['Routing Rules'], description: 'Get routing rule by ID', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const rule = await deps.routingRuleRepository.findById(createRoutingRuleId(id));

    if (!rule) {
      throw new RoutingRuleNotFoundError(id);
    }

    return reply.send({ data: toRoutingRuleDto(rule) });
  });

  // PUT /api/routing-rules/:id
  app.put('/:id', {
    schema: { tags: ['Routing Rules'], description: 'Update routing rule', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(updateRoutingRuleSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema, body: updateRoutingRuleSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as Record<string, unknown>;

    const targetEndpoint = body['targetEndpoint'] as { url?: string } | undefined;
    if (targetEndpoint?.url) {
      enforceHttpsUrl(deps.config, targetEndpoint.url);
    }
    const rule = await deps.routingRuleRepository.update(
      createRoutingRuleId(id),
      body as Parameters<typeof deps.routingRuleRepository.update>[1],
    );
    return reply.send({ data: toRoutingRuleDto(rule) });
  });

  // DELETE /api/routing-rules/:id
  app.delete('/:id', {
    schema: { tags: ['Routing Rules'], description: 'Delete routing rule', params: toJsonSchema(uuidParamSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    await deps.routingRuleRepository.delete(createRoutingRuleId(id));
    return reply.status(204).send();
  });

  // POST /api/routing-rules/:id/test
  app.post('/:id/test', {
    schema: { tags: ['Routing Rules'], description: 'Test rule against sample email', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(testRoutingRuleSchema) },
    config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema, body: testRoutingRuleSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as {
      subject: string;
      sender: string;
      recipients: string[];
      bodyText?: string | null;
      headers?: Record<string, string>;
    };

    const rule = await deps.routingRuleRepository.findById(createRoutingRuleId(id));
    if (!rule) {
      throw new RoutingRuleNotFoundError(id);
    }

    // Build a mock IngestedEmail for testing
    const mockEmail: IngestedEmail = {
      id: createIngestedEmailId('00000000-0000-0000-0000-000000000000'),
      imapAccountId: createImapAccountId('00000000-0000-0000-0000-000000000000'),
      childEmailId: createChildEmailId('00000000-0000-0000-0000-000000000000'),
      messageId: '<test@test>',
      subject: body.subject,
      sender: body.sender,
      recipients: body.recipients,
      dateReceived: new Date(),
      bodyText: body.bodyText ?? null,
      bodyHtml: null,
      attachmentsRef: [],
      headers: body.headers ?? {},
      rawSource: null,
      ingestedAt: new Date(),
      deletedFromImapAt: null,
    };

    const matched = evaluateMatchCriteria(mockEmail, rule.matchCriteria);

    return reply.send({ data: { matched } });
  });

  // GET /api/routing-rules/:id/dispatch-log
  app.get('/:id/dispatch-log', {
    schema: { tags: ['Routing Rules'], description: 'Get dispatch log for rule', params: toJsonSchema(uuidParamSchema), querystring: toJsonSchema(paginationSchema) },
    preHandler: [validate({ params: uuidParamSchema, querystring: paginationSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const query = request.query as { limit: number; offset: number };

    const rule = await deps.routingRuleRepository.findById(createRoutingRuleId(id));
    if (!rule) {
      throw new RoutingRuleNotFoundError(id);
    }

    const logs = await deps.dispatchLogRepository.findByRuleId(createRoutingRuleId(id));

    return reply.send({
      data: logs.map(toDispatchLogDto),
      meta: { limit: query.limit, offset: query.offset },
    });
  });
}
