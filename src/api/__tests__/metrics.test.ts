import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer } from './helpers.js';

describe('GET /metrics', () => {
  let server: FastifyInstance;

  beforeAll(async () => {
    ({ server } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('should return 200 with metrics output', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/metrics',
    });

    expect(response.statusCode).toBe(200);
    expect(typeof response.body).toBe('string');
  });

  it('should not require authentication', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/metrics',
    });

    expect(response.statusCode).toBe(200);
  });
});
