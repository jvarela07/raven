import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';

describe('Admin authentication', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('should return 401 when Authorization header is missing', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/categories',
    });

    expect(response.statusCode).toBe(401);
    const body = response.json();
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  it('should return 401 when Authorization header format is invalid', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/categories',
      headers: { authorization: 'Basic some-token' },
    });

    expect(response.statusCode).toBe(401);
    const body = response.json();
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  it('should return 401 when API key is wrong', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/categories',
      headers: { authorization: 'Bearer wrong_key' },
    });

    expect(response.statusCode).toBe(401);
    const body = response.json();
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  it('should return 200 when API key is valid', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/categories',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
  });

  it('should support multiple admin keys', async () => {
    const { server: multiKeyServer } = await createTestServer({
      config: {
        nodeEnv: 'test',
        port: 3000,
        logLevel: 'error',
        database: { url: 'postgresql://test:test@localhost:5432/test' },
        encryption: { key: 'a'.repeat(64) },
        apiKeySalt: 'test-salt',
        adminApiKeys: ['key_one', 'key_two'],
      },
    });

    const response = await multiKeyServer.inject({
      method: 'GET',
      url: '/api/categories',
      headers: { authorization: 'Bearer key_two' },
    });

    expect(response.statusCode).toBe(200);
    await multiKeyServer.close();
  });
});
