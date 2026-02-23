import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { ChildEmail } from '../../domain/entities/index.js';
import type { ChildEmailId, ImapAccountId } from '../../shared/types/index.js';
import { EmailAddress } from '../../domain/value-objects/index.js';

const mockChildEmail: ChildEmail = {
  id: 'child-1' as ChildEmailId,
  address: EmailAddress.create('test@example.com'),
  displayName: 'Test Child',
  notes: null,
  imapAccountId: 'imap-1' as ImapAccountId,
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
};

describe('Child Emails API', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('GET /api/child-emails should list child emails', async () => {
    vi.mocked(deps.childEmailRepository.findAll).mockResolvedValueOnce([mockChildEmail]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/child-emails',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].address).toBe('test@example.com');
  });

  it('GET /api/child-emails/:id should return a child email', async () => {
    vi.mocked(deps.childEmailRepository.findById).mockResolvedValueOnce(mockChildEmail);

    const response = await server.inject({
      method: 'GET',
      url: '/api/child-emails/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.address).toBe('test@example.com');
  });

  it('GET /api/child-emails/:id should return 404 when not found', async () => {
    vi.mocked(deps.childEmailRepository.findById).mockResolvedValueOnce(null);

    const response = await server.inject({
      method: 'GET',
      url: '/api/child-emails/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(404);
  });

  it('POST /api/child-emails/bulk-assign should assign child emails to category', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/child-emails/bulk-assign',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: {
        categoryId: '019560a0-0000-7000-8000-000000000001',
        childEmailIds: ['019560a0-0000-7000-8000-000000000002'],
      },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.assigned).toBe(1);
    expect(deps.categoryService.addChildEmails).toHaveBeenCalled();
  });
});
