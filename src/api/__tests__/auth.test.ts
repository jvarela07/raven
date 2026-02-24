import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import {
  createTestServer,
  TEST_SESSION_TOKEN,
  TEST_ADMIN_USER,
  createSessionCookie,
  type TestDeps,
} from './helpers.js';
import { InvalidCredentialsError } from '../../shared/errors/index.js';

describe('Auth routes', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  describe('POST /api/auth/login', () => {
    it('should return 200 and set session cookie with valid credentials', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'testadmin', password: 'valid_password' },
      });

      expect(response.statusCode).toBe(200);

      const body = response.json();
      expect(body.data.user).toEqual({
        id: TEST_ADMIN_USER.id,
        username: TEST_ADMIN_USER.username,
        role: TEST_ADMIN_USER.role,
      });

      const setCookie = response.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      expect(String(setCookie)).toContain('raven_session=');
    });

    it('should return 401 with invalid credentials', async () => {
      vi.mocked(deps.adminUserService.login).mockRejectedValueOnce(
        new InvalidCredentialsError(),
      );

      const response = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { username: 'wrong', password: 'wrong_password' },
      });

      expect(response.statusCode).toBe(401);
      const body = response.json();
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should return 400 with missing body', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: {},
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should clear the session cookie', async () => {
      const response = await server.inject({
        method: 'POST',
        url: '/api/auth/logout',
        headers: { cookie: createSessionCookie() },
      });

      expect(response.statusCode).toBe(200);

      const body = response.json();
      expect(body.data.message).toBe('Logged out successfully');

      const setCookie = response.headers['set-cookie'];
      expect(setCookie).toBeDefined();
      // When clearing a cookie, the Max-Age is set to 0 or the cookie value is cleared
      expect(String(setCookie)).toContain('raven_session=');
    });
  });

  describe('GET /api/auth/me', () => {
    it('should return user info with valid session cookie', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { cookie: createSessionCookie() },
      });

      expect(response.statusCode).toBe(200);

      const body = response.json();
      expect(body.data.user).toEqual({
        id: TEST_ADMIN_USER.id,
        username: TEST_ADMIN_USER.username,
        role: TEST_ADMIN_USER.role,
      });
    });

    it('should return 401 without a session cookie', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/auth/me',
      });

      expect(response.statusCode).toBe(401);
      const body = response.json();
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should return 401 with an invalid session token', async () => {
      const response = await server.inject({
        method: 'GET',
        url: '/api/auth/me',
        headers: { cookie: createSessionCookie('invalid_token_value') },
      });

      expect(response.statusCode).toBe(401);
      const body = response.json();
      expect(body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });
});
