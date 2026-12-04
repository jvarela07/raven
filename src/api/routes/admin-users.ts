import type { FastifyInstance, FastifyPluginOptions } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { validate } from '../middleware/validate.js';
import { requireRole } from '../middleware/require-role.js';
import { uuidParamSchema } from '../schemas/common.js';
import {
  createAdminUserSchema,
  updateAdminUserSchema,
  changePasswordSchema,
} from '../schemas/admin-users.js';
import { toJsonSchema } from '../schemas/openapi-helpers.js';
import { createAdminUserId } from '../../shared/types/index.js';
import { AdminRole } from '../../domain/value-objects/index.js';
import type { AdminRole as AdminRoleType } from '../../domain/value-objects/index.js';

function toAdminUserDto(user: {
  id: string;
  username: string;
  role: AdminRoleType;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): {
  id: string;
  username: string;
  role: AdminRoleType;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
} {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function adminUserRoutes(
  app: FastifyInstance,
  opts: FastifyPluginOptions & { deps: ServerDependencies },
): void {
  const { deps } = opts;
  const superAdminOnly = requireRole(AdminRole.SUPER_ADMIN);

  // POST /api/admin-users
  app.post('/', {
    schema: { tags: ['Admin Users'], description: 'Create admin user', body: toJsonSchema(createAdminUserSchema) },
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    preHandler: [superAdminOnly, validate({ body: createAdminUserSchema })],
  }, async (request, reply) => {
    const body = request.body as { username: string; password: string; role: AdminRoleType };
    const actorUsername = request.authContext?.type === 'admin' ? request.authContext.username : 'unknown';

    const user = await deps.adminUserService.createUser(
      { username: body.username, role: body.role },
      body.password,
      actorUsername,
    );

    return reply.status(201).send({ data: toAdminUserDto(user) });
  });

  // GET /api/admin-users
  app.get('/', {
    schema: { tags: ['Admin Users'], description: 'List all admin users' },
    preHandler: [superAdminOnly],
  }, async (_request, reply) => {
    const users = await deps.adminUserService.listUsers();
    return reply.send({ data: users.map(toAdminUserDto) });
  });

  // GET /api/admin-users/:id
  app.get('/:id', {
    schema: { tags: ['Admin Users'], description: 'Get admin user by ID', params: toJsonSchema(uuidParamSchema) },
    preHandler: [superAdminOnly, validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const user = await deps.adminUserService.getUser(createAdminUserId(id));
    return reply.send({ data: toAdminUserDto(user) });
  });

  // PUT /api/admin-users/:id
  app.put('/:id', {
    schema: { tags: ['Admin Users'], description: 'Update admin user', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(updateAdminUserSchema) },
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    preHandler: [superAdminOnly, validate({ params: uuidParamSchema, body: updateAdminUserSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as { username?: string; role?: AdminRoleType; isActive?: boolean };
    const actorUsername = request.authContext?.type === 'admin' ? request.authContext.username : 'unknown';

    const user = await deps.adminUserService.updateUser(createAdminUserId(id), body, actorUsername);
    return reply.send({ data: toAdminUserDto(user) });
  });

  // DELETE /api/admin-users/:id
  app.delete('/:id', {
    schema: { tags: ['Admin Users'], description: 'Delete admin user', params: toJsonSchema(uuidParamSchema) },
    config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    preHandler: [superAdminOnly, validate({ params: uuidParamSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const actorUsername = request.authContext?.type === 'admin' ? request.authContext.username : 'unknown';

    await deps.adminUserService.deleteUser(createAdminUserId(id), actorUsername);
    return reply.status(204).send();
  });

  // PUT /api/admin-users/:id/password
  app.put('/:id/password', {
    schema: { tags: ['Admin Users'], description: 'Change admin user password', params: toJsonSchema(uuidParamSchema), body: toJsonSchema(changePasswordSchema) },
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    preHandler: [superAdminOnly, validate({ params: uuidParamSchema, body: changePasswordSchema })],
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { newPassword } = request.body as { newPassword: string };
    const actorUsername = request.authContext?.type === 'admin' ? request.authContext.username : 'unknown';

    await deps.adminUserService.changePassword(createAdminUserId(id), newPassword, actorUsername);
    return reply.send({ data: { message: 'Password changed successfully' } });
  });
}
