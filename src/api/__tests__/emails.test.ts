import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { IngestedEmail } from '../../domain/entities/index.js';
import type { IngestedEmailId, ImapAccountId, ChildEmailId } from '../../shared/types/index.js';

const mockEmail: IngestedEmail = {
  id: 'email-1' as IngestedEmailId,
  imapAccountId: 'acc-1' as ImapAccountId,
  childEmailId: 'child-1' as ChildEmailId,
  messageId: '<test@example.com>',
  subject: 'Test Subject',
  sender: 'sender@example.com',
  recipients: ['recipient@example.com'],
  dateReceived: new Date('2025-01-15'),
  bodyText: 'Hello world',
  bodyHtml: null,
  attachmentsRef: [],
  headers: { from: 'sender@example.com' },
  rawSource: 'raw email source here',
  ingestedAt: new Date('2025-01-15'),
  deletedFromImapAt: null,
};

describe('Emails API', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('GET /api/emails should search emails', async () => {
    vi.mocked(deps.ingestedEmailRepository.search).mockResolvedValueOnce([mockEmail]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/emails?limit=10&offset=0',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].subject).toBe('Test Subject');
    // rawSource should NOT be in the response
    expect(body.data[0].rawSource).toBeUndefined();
    expect(body.meta.limit).toBe(10);
    expect(body.meta.offset).toBe(0);
  });

  it('GET /api/emails should resolve categoryId to childEmailIds', async () => {
    vi.mocked(deps.categoryRepository.getChildEmailIds).mockResolvedValueOnce(['child-1' as ChildEmailId]);
    vi.mocked(deps.ingestedEmailRepository.search).mockResolvedValueOnce([mockEmail]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/emails?categoryId=019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    expect(deps.categoryRepository.getChildEmailIds).toHaveBeenCalled();
  });

  it('GET /api/emails/:id should return an email', async () => {
    vi.mocked(deps.ingestedEmailRepository.findById).mockResolvedValueOnce(mockEmail);

    const response = await server.inject({
      method: 'GET',
      url: '/api/emails/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.subject).toBe('Test Subject');
  });

  it('GET /api/emails/:id should return 404 when not found', async () => {
    vi.mocked(deps.ingestedEmailRepository.findById).mockResolvedValueOnce(null);

    const response = await server.inject({
      method: 'GET',
      url: '/api/emails/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(404);
    const body = response.json();
    expect(body.error.code).toBe('INGESTED_EMAIL_NOT_FOUND');
  });

  it('GET /api/emails should use default pagination', async () => {
    vi.mocked(deps.ingestedEmailRepository.search).mockResolvedValueOnce([]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/emails',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.meta.limit).toBe(20);
    expect(body.meta.offset).toBe(0);
  });
});
