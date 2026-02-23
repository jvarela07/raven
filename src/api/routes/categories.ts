import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { uuidParamSchema } from '../schemas/common.js';
import {
  createCategorySchema,
  updateCategorySchema,
  categoryMembersSchema,
} from '../schemas/categories.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { toCategoryDto, toChildEmailDto } from '../dtos/transforms.js';
import { createCategoryId, createChildEmailId } from '../../shared/types/index.js';

export function categoryRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;

  // POST /api/categories
  app.post('/', {
    schema: { tags: ['Categories'], description: 'Create category', body: toJsonSchema(createCategorySchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ body: createCategorySchema })],
  }, async (request, reply) => {
    const body = request.body as { name: string; description?: string; metadata?: Record<string, unknown> };
    const category = await deps.categoryService.createCategory(body);
    return reply.status(201).send({ data: toCategoryDto(category) });
  });

  // GET /api/categories
  app.get('/', {
    schema: { tags: ['Categories'], description: 'List categories' },
  }, async (_request, reply) => {
    const categories = await deps.categoryService.listCategories();
    return reply.send({ data: categories.map(toCategoryDto) });
  });

  // GET /api/categories/:id
  app.get('/:id', {
    schema: { tags: ['Categories'], description: 'Get category by ID', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const category = await deps.categoryService.getCategory(createCategoryId(id));
    return reply.send({ data: toCategoryDto(category) });
  });

  // PUT /api/categories/:id
  app.put('/:id', {
    schema: { tags: ['Categories'], description: 'Update category', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(updateCategorySchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema, body: updateCategorySchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { name?: string; description?: string | null; metadata?: Record<string, unknown> };
    const category = await deps.categoryService.updateCategory(createCategoryId(id), {
      name: body.name,
      description: body.description ?? undefined,
      metadata: body.metadata,
    });
    return reply.send({ data: toCategoryDto(category) });
  });

  // DELETE /api/categories/:id
  app.delete('/:id', {
    schema: { tags: ['Categories'], description: 'Delete category', params: toJsonSchema(uuidParamSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    await deps.categoryService.deleteCategory(createCategoryId(id));
    return reply.status(204).send();
  });

  // GET /api/categories/:id/members
  app.get('/:id/members', {
    schema: { tags: ['Categories'], description: 'Get category members', params: toJsonSchema(uuidParamSchema) },
    preHandler: [validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const childEmails = await deps.categoryService.getChildEmailsInCategory(createCategoryId(id));
    return reply.send({ data: childEmails.map(toChildEmailDto) });
  });

  // POST /api/categories/:id/members
  app.post('/:id/members', {
    schema: { tags: ['Categories'], description: 'Add members to category', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(categoryMembersSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema, body: categoryMembersSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { childEmailIds: string[] };
    await deps.categoryService.addChildEmails(
      createCategoryId(id),
      body.childEmailIds.map(createChildEmailId),
    );
    return reply.send({ data: { added: body.childEmailIds.length } });
  });

  // DELETE /api/categories/:id/members
  app.delete('/:id/members', {
    schema: { tags: ['Categories'], description: 'Remove members from category', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(categoryMembersSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [validate({ params: uuidParamSchema, body: categoryMembersSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { childEmailIds: string[] };
    await deps.categoryService.removeChildEmails(
      createCategoryId(id),
      body.childEmailIds.map(createChildEmailId),
    );
    return reply.send({ data: { removed: body.childEmailIds.length } });
  });
}
