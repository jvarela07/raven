import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';

describe('Request Validation', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('should return 400 with details when required body fields are missing', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/imap-accounts',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: {},
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.message).toBe('Request validation failed');
    expect(body.error.details).toBeInstanceOf(Array);
    expect(body.error.details.length).toBeGreaterThan(0);
    expect(body.error.details[0]).toHaveProperty('field');
    expect(body.error.details[0]).toHaveProperty('message');
  });

  it('should return 400 for invalid UUID in path params', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/imap-accounts/not-a-valid-uuid',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(body.error.details.some((d: { field: string }) => d.field === 'id')).toBe(true);
  });

  it('should coerce query string pagination defaults', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/emails',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    // Should succeed with defaults (limit=20, offset=0)
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.meta.limit).toBe(20);
    expect(body.meta.offset).toBe(0);
  });

  it('should reject pagination with limit exceeding max', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/emails?limit=500',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('should return 400 for invalid enum values in body', async () => {
    const response = await server.inject({
      method: 'PUT',
      url: '/api/external-entities/019560a0-0000-7000-8000-000000000001/categories/019560a0-0000-7000-8000-000000000002/access',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: { status: 'INVALID_STATUS' },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});
