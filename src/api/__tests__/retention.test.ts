import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { EmailRetentionService } from '../../application/services/index.js';

describe('POST /api/retention/purge', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('should return 401 without admin auth', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/retention/purge',
    });

    expect(response.statusCode).toBe(401);
  });

  it('should return purge result with admin auth', async () => {
    vi.mocked(deps.emailRetentionService as { purgeExpiredEmails: ReturnType<typeof vi.fn> }).purgeExpiredEmails.mockResolvedValue({
      totalDeleted: 5,
      accountResults: [
        { accountId: 'acc-1', accountName: 'Account 1', ttlDays: 90, deletedCount: 5 },
      ],
    });

    const response = await server.inject({
      method: 'POST',
      url: '/api/retention/purge',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.totalDeleted).toBe(5);
    expect(body.data.accountResults).toHaveLength(1);
    expect(body.data.accountResults[0].accountId).toBe('acc-1');
  });

  it('should return zero results when nothing to purge', async () => {
    vi.mocked(deps.emailRetentionService as { purgeExpiredEmails: ReturnType<typeof vi.fn> }).purgeExpiredEmails.mockResolvedValue({
      totalDeleted: 0,
      accountResults: [],
    });

    const response = await server.inject({
      method: 'POST',
      url: '/api/retention/purge',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.totalDeleted).toBe(0);
    expect(body.data.accountResults).toHaveLength(0);
  });
});
