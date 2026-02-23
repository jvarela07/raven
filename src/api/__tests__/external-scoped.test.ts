import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ENTITY_API_KEY, ENTITY_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { ExternalEntity, IngestedEmail, ChildEmail } from '../../domain/entities/index.js';
import type { ExternalEntityId, IngestedEmailId, ChildEmailId, ImapAccountId } from '../../shared/types/index.js';
import { EmailAddress } from '../../domain/value-objects/index.js';

function createMockEntity(): ExternalEntity {
  return {
    id: 'entity-1' as ExternalEntityId,
    name: 'Test Entity',
    apiKeyHash: `hashed_${ENTITY_API_KEY}`,
    webhookUrl: null,
    contactInfo: null,
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
  };
}

const mockEmail: IngestedEmail = {
  id: 'email-1' as IngestedEmailId,
  messageId: '<msg-1@example.com>',
  childEmailId: 'child-1' as ChildEmailId,
  imapAccountId: 'imap-1' as ImapAccountId,
  sender: 'sender@example.com',
  recipients: ['recipient@example.com'],
  subject: 'Test Email',
  bodyText: 'Hello',
  bodyHtml: '<p>Hello</p>',
  rawSource: 'RAW SOURCE DATA',
  dateReceived: new Date('2025-01-15'),
  ingestedAt: new Date('2025-01-15'),
  attachmentsRef: [],
  headers: {},
  deletedFromImapAt: null,
};

const mockChildEmail: ChildEmail = {
  id: 'child-1' as ChildEmailId,
  address: EmailAddress.create('child@example.com'),
  displayName: 'Test Child',
  notes: null,
  imapAccountId: 'imap-1' as ImapAccountId,
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
};

describe('External Scoped API', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  beforeEach(() => {
    // Set up entity auth for each test
    vi.mocked(deps.externalEntityRepository.findByApiKeyHash).mockResolvedValue(createMockEntity());
  });

  it('GET /api/external/emails should return scoped emails', async () => {
    vi.mocked(deps.scopedEmailAccessService.searchEmails).mockResolvedValueOnce({
      emails: [mockEmail],
      accessibleChildEmailIds: ['child-1' as ChildEmailId],
    });

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/emails',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].subject).toBe('Test Email');
    // rawSource should be stripped
    expect(body.data[0].rawSource).toBeUndefined();
    expect(body.meta.accessibleChildEmailIds).toEqual(['child-1']);
    expect(deps.scopedEmailAccessService.searchEmails).toHaveBeenCalledWith(
      'entity-1',
      expect.objectContaining({ limit: 20, offset: 0 }),
    );
  });

  it('GET /api/external/emails should pass query params to service', async () => {
    vi.mocked(deps.scopedEmailAccessService.searchEmails).mockResolvedValueOnce({
      emails: [],
      accessibleChildEmailIds: [],
    });

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/emails?limit=10&offset=5&keyword=test',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    expect(deps.scopedEmailAccessService.searchEmails).toHaveBeenCalledWith(
      'entity-1',
      expect.objectContaining({ limit: 10, offset: 5, keyword: 'test' }),
    );
  });

  it('GET /api/external/emails/:id should return a single scoped email', async () => {
    vi.mocked(deps.scopedEmailAccessService.getEmail).mockResolvedValueOnce(mockEmail);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/emails/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.subject).toBe('Test Email');
    expect(body.data.rawSource).toBeUndefined();
    expect(deps.scopedEmailAccessService.getEmail).toHaveBeenCalledWith(
      'entity-1',
      '019560a0-0000-7000-8000-000000000001',
    );
  });

  it('GET /api/external/child-emails should return accessible child emails', async () => {
    vi.mocked(deps.scopedEmailAccessService.getAccessibleChildEmails).mockResolvedValueOnce([mockChildEmail]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/child-emails',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].address).toBe('child@example.com');
    expect(deps.scopedEmailAccessService.getAccessibleChildEmails).toHaveBeenCalledWith('entity-1');
  });

  it('should require entity auth for scoped endpoints', async () => {
    // Reset the mock to return null (no entity found)
    vi.mocked(deps.externalEntityRepository.findByApiKeyHash).mockResolvedValueOnce(null);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/emails',
      headers: { authorization: 'Bearer invalid_key' },
    });

    expect(response.statusCode).toBe(401);
  });

  it('GET /api/external/emails/:id should validate UUID param', async () => {
    const response = await server.inject({
      method: 'GET',
      url: '/api/external/emails/not-a-uuid',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });
});
