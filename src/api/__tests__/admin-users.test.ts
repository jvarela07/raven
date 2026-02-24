import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, TEST_ADMIN_USER, type TestDeps } from './helpers.js';
import { createAdminUserId } from '../../shared/types/index.js';
import { AdminRole } from '../../domain/value-objects/index.js';

describe('Admin user management routes', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('POST /api/admin-users creates a user and returns 201', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/admin-users',
      headers: { authorization: ADMIN_AUTH_HEADER },
      payload: {
        username: 'newadmin',
        password: 'securepassword123',
        role: 'SUPER_ADMIN',
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.data).toBeDefined();
    expect(body.data.id).toBe(TEST_ADMIN_USER.id);
    expect(body.data.username).toBe(TEST_ADMIN_USER.username);
    expect(body.data.role).toBe(AdminRole.SUPER_ADMIN);
    expect(body.data.passwordHash).toBeUndefined();
  });

  it('GET /api/admin-users returns list of users', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/admin-users',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toBeInstanceOf(Array);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(TEST_ADMIN_USER.id);
  });

  it('GET /api/admin-users/:id returns a user', async () => {
    const response = await server.inject({
      method: 'GET',
      url: `/api/admin-users/${TEST_ADMIN_USER.id}`,
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toBeDefined();
    expect(body.data.id).toBe(TEST_ADMIN_USER.id);
    expect(body.data.username).toBe(TEST_ADMIN_USER.username);
  });

  it('PUT /api/admin-users/:id updates a user', async () => {
    const response = await server.inject({
      method: 'PUT',
      url: `/api/admin-users/${TEST_ADMIN_USER.id}`,
      headers: { authorization: ADMIN_AUTH_HEADER },
      payload: {
        username: 'updatedadmin',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toBeDefined();
    expect(body.data.id).toBe(TEST_ADMIN_USER.id);
  });

  it('DELETE /api/admin-users/:id returns 204', async () => {
    const response = await server.inject({
      method: 'DELETE',
      url: `/api/admin-users/${TEST_ADMIN_USER.id}`,
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(204);
    expect(response.body).toBe('');
  });

  it('PUT /api/admin-users/:id/password changes password', async () => {
    const response = await server.inject({
      method: 'PUT',
      url: `/api/admin-users/${TEST_ADMIN_USER.id}/password`,
      headers: { authorization: ADMIN_AUTH_HEADER },
      payload: {
        newPassword: 'newsecurepass123',
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.message).toBe('Password changed successfully');
  });

  it('POST /api/admin-users rejects password shorter than 12 chars', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/admin-users',
      headers: { authorization: ADMIN_AUTH_HEADER },
      payload: {
        username: 'newadmin',
        password: 'short',
        role: 'SUPER_ADMIN',
      },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.error).toBeDefined();
  });

  it('Viewer role cannot access admin-users (403)', async () => {
    const viewerUser = {
      ...TEST_ADMIN_USER,
      id: createAdminUserId('019370a0-0000-7000-8000-000000000002'),
      username: 'viewer',
      role: AdminRole.VIEWER,
    };

    const viewerSessionToken = 'viewer_session_token';

    const { server: viewerServer } = await createTestServer({
      adminUserService: {
        createUser: vi.fn().mockResolvedValue(viewerUser),
        getUser: vi.fn().mockResolvedValue(viewerUser),
        listUsers: vi.fn().mockResolvedValue([viewerUser]),
        updateUser: vi.fn().mockResolvedValue(viewerUser),
        deleteUser: vi.fn().mockResolvedValue(undefined),
        changePassword: vi.fn().mockResolvedValue(undefined),
        login: vi.fn().mockResolvedValue({ token: viewerSessionToken, user: viewerUser }),
        validateSession: vi.fn().mockImplementation(async (token: string) => {
          if (token === viewerSessionToken) {
            return { user: viewerUser };
          }
          throw new Error('Invalid session');
        }),
        logout: vi.fn().mockResolvedValue(undefined),
        purgeExpiredSessions: vi.fn().mockResolvedValue(0),
        ensureDefaultAdminExists: vi.fn().mockResolvedValue(undefined),
      } as unknown as TestDeps['adminUserService'],
    });

    try {
      const response = await viewerServer.inject({
        method: 'GET',
        url: '/api/admin-users',
        cookies: { raven_session: viewerSessionToken },
      });

      expect(response.statusCode).toBe(403);
      const body = response.json();
      expect(body.error.code).toBe('INSUFFICIENT_PERMISSIONS');
    } finally {
      await viewerServer.close();
    }
  });
});
