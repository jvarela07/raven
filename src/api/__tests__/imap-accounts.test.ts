import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { ImapAccount } from '../../domain/entities/index.js';
import type { ImapAccountId } from '../../shared/types/index.js';

const mockAccount: ImapAccount = {
  id: 'acc-1' as ImapAccountId,
  name: 'Test Account',
  connectionConfig: {
    host: 'imap.example.com',
    port: 993,
    tls: true,
    username: 'user@example.com',
    encryptedPassword: 'encrypted_secret',
    pollingStrategy: 'INTERVAL',
    pollingIntervalMs: 60000,
    fetchStrategy: 'UNSEEN',
  },
  health: {
    connectionState: 'DISCONNECTED',
    lastSuccessfulPoll: null,
    consecutiveErrors: 0,
    lastError: null,
  },
  retentionTtlDays: null,
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
};

describe('IMAP Accounts API', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('POST /api/imap-accounts should create an account and encrypt password', async () => {
    vi.mocked(deps.imapAccountRepository.create).mockResolvedValueOnce(mockAccount);

    const response = await server.inject({
      method: 'POST',
      url: '/api/imap-accounts',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: {
        name: 'Test Account',
        connectionConfig: {
          host: 'imap.example.com',
          port: 993,
          tls: true,
          username: 'user@example.com',
          password: 'secret',
          pollingStrategy: 'INTERVAL',
          pollingIntervalMs: 60000,
          fetchStrategy: 'UNSEEN',
        },
      },
    });

    expect(response.statusCode).toBe(201);
    expect(deps.encryptionService.encrypt).toHaveBeenCalledWith('secret');

    const body = response.json();
    expect(body.data.name).toBe('Test Account');
    // encryptedPassword should NOT be in the response
    expect(body.data.connectionConfig.encryptedPassword).toBeUndefined();
    expect(body.data.connectionConfig.password).toBeUndefined();
  });

  it('GET /api/imap-accounts should list accounts', async () => {
    vi.mocked(deps.imapAccountRepository.findAll).mockResolvedValueOnce([mockAccount]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/imap-accounts',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].connectionConfig.encryptedPassword).toBeUndefined();
  });

  it('GET /api/imap-accounts/:id should return 404 when not found', async () => {
    vi.mocked(deps.imapAccountRepository.findById).mockResolvedValueOnce(null);

    const response = await server.inject({
      method: 'GET',
      url: '/api/imap-accounts/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(404);
    const body = response.json();
    expect(body.error.code).toBe('IMAP_ACCOUNT_NOT_FOUND');
  });

  it('GET /api/imap-accounts/:id should return account when found', async () => {
    vi.mocked(deps.imapAccountRepository.findById).mockResolvedValueOnce(mockAccount);

    const response = await server.inject({
      method: 'GET',
      url: '/api/imap-accounts/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.name).toBe('Test Account');
  });

  it('DELETE /api/imap-accounts/:id should stop polling before deleting', async () => {
    vi.mocked(deps.connectionManager.isPolling).mockReturnValueOnce(true);

    const response = await server.inject({
      method: 'DELETE',
      url: '/api/imap-accounts/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(204);
    expect(deps.connectionManager.stopPolling).toHaveBeenCalled();
  });

  it('POST /api/imap-accounts/:id/test should test connection', async () => {
    vi.mocked(deps.imapAccountRepository.findById).mockResolvedValueOnce(mockAccount);

    const response = await server.inject({
      method: 'POST',
      url: '/api/imap-accounts/019560a0-0000-7000-8000-000000000001/test',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.success).toBe(true);
  });

  it('POST /api/imap-accounts/:id/poll should trigger manual poll', async () => {
    vi.mocked(deps.imapAccountRepository.findById).mockResolvedValueOnce(mockAccount);

    const response = await server.inject({
      method: 'POST',
      url: '/api/imap-accounts/019560a0-0000-7000-8000-000000000001/poll',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    expect(deps.emailIngestionService.ingestFromAccount).toHaveBeenCalled();
  });
});
