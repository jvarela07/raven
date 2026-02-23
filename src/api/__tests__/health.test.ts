import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { ImapAccount } from '../../domain/entities/index.js';
import { ConnectionState } from '../../domain/entities/index.js';
import type { ImapAccountId } from '../../shared/types/index.js';
import { createImapAccountId } from '../../shared/types/index.js';

describe('Health endpoint', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('should return 200 with health data', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.status).toBe('ok');
    expect(body.data.timestamp).toBeDefined();
    expect(body.data.activePollers).toBe(2);
    expect(typeof body.data.uptime).toBe('number');
  });

  it('should not require authentication', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
  });

  it('should include x-request-id header in response', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.headers['x-request-id']).toBeDefined();
  });
});

describe('GET /health/ready', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  afterAll(async () => {
    if (server) await server.close();
  });

  it('should return 200 when DB healthy and pollers active', async () => {
    ({ server, deps } = await createTestServer());
    const response = await server.inject({ method: 'GET', url: '/health/ready' });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.ready).toBe(true);
    expect(body.data.checks.database).toBe('ok');
    expect(body.data.checks.pollers).toBe('ok');
  });

  it('should return 503 when DB is unhealthy', async () => {
    ({ server, deps } = await createTestServer({
      databaseHealthCheck: { isHealthy: vi.fn().mockResolvedValue(false) },
    }));
    const response = await server.inject({ method: 'GET', url: '/health/ready' });

    expect(response.statusCode).toBe(503);
    const body = response.json();
    expect(body.data.ready).toBe(false);
    expect(body.data.checks.database).toBe('failed');
  });

  it('should return 503 when no pollers are active', async () => {
    ({ server, deps } = await createTestServer({
      connectionManager: {
        startPolling: vi.fn().mockResolvedValue(undefined),
        stopPolling: vi.fn(),
        startAll: vi.fn().mockResolvedValue(undefined),
        stopAll: vi.fn(),
        getActivePollerCount: vi.fn().mockReturnValue(0),
        isPolling: vi.fn().mockReturnValue(false),
        calculateBackoffDelay: vi.fn().mockReturnValue(5000),
      } as unknown as TestDeps['connectionManager'],
    }));
    const response = await server.inject({ method: 'GET', url: '/health/ready' });

    expect(response.statusCode).toBe(503);
    const body = response.json();
    expect(body.data.ready).toBe(false);
    expect(body.data.checks.pollers).toBe('none_active');
  });

  it('should not require authentication', async () => {
    ({ server, deps } = await createTestServer());
    const response = await server.inject({ method: 'GET', url: '/health/ready' });
    expect(response.statusCode).toBe(200);
  });
});

describe('GET /health/detailed', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  afterAll(async () => {
    if (server) await server.close();
  });

  it('should return 401 without admin auth', async () => {
    ({ server, deps } = await createTestServer());
    const response = await server.inject({ method: 'GET', url: '/health/detailed' });

    expect(response.statusCode).toBe(401);
  });

  it('should return per-account status with admin auth', async () => {
    const mockAccount: ImapAccount = {
      id: createImapAccountId('00000000-0000-0000-0000-000000000001'),
      name: 'Test Account',
      connectionConfig: {
        host: 'imap.test.com',
        port: 993,
        tls: true,
        username: 'test',
        encryptedPassword: 'encrypted',
        pollingStrategy: 'INTERVAL' as const,
        pollingIntervalMs: 60000,
        fetchStrategy: 'UNSEEN' as const,
      },
      health: {
        connectionState: ConnectionState.CONNECTED,
        lastSuccessfulPoll: new Date('2026-01-01T00:00:00Z'),
        consecutiveErrors: 0,
        lastError: null,
      },
      retentionTtlDays: null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    ({ server, deps } = await createTestServer());
    vi.mocked(deps.imapAccountRepository.findAll).mockResolvedValue([mockAccount]);

    const response = await server.inject({
      method: 'GET',
      url: '/health/detailed',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.status).toBe('ok');
    expect(body.data.database).toBe('ok');
    expect(body.data.imapAccounts).toHaveLength(1);
    expect(body.data.imapAccounts[0].name).toBe('Test Account');
    expect(body.data.imapAccounts[0].connectionState).toBe('CONNECTED');
  });
});
