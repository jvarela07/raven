import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ENTITY_API_KEY, ENTITY_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { ExternalEntity } from '../../domain/entities/index.js';
import type { ExternalEntityId } from '../../shared/types/index.js';

function createMockEntity(overrides: Partial<ExternalEntity> = {}): ExternalEntity {
  return {
    id: 'entity-1' as ExternalEntityId,
    name: 'Test Entity',
    apiKeyHash: `hashed_${ENTITY_API_KEY}`,
    webhookUrl: null,
    contactInfo: null,
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

describe('Entity authentication', () => {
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
      url: '/api/external/child-emails',
    });

    expect(response.statusCode).toBe(401);
    const body = response.json();
    expect(body.error.code).toBe('UNAUTHORIZED');
  });

  it('should return 401 when entity is not found', async () => {
    vi.mocked(deps.externalEntityRepository.findByApiKeyHash).mockResolvedValueOnce(null);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/child-emails',
      headers: { authorization: 'Bearer unknown_key' },
    });

    expect(response.statusCode).toBe(401);
  });

  it('should return 403 when entity is inactive', async () => {
    const inactiveEntity = createMockEntity({ isActive: false });
    vi.mocked(deps.externalEntityRepository.findByApiKeyHash).mockResolvedValueOnce(inactiveEntity);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/child-emails',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(403);
    const body = response.json();
    expect(body.error.code).toBe('FORBIDDEN');
  });

  it('should succeed with a valid active entity', async () => {
    const entity = createMockEntity();
    vi.mocked(deps.externalEntityRepository.findByApiKeyHash).mockResolvedValueOnce(entity);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external/child-emails',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
  });

  it('should not allow entity auth on admin routes', async () => {
    const entity = createMockEntity();
    vi.mocked(deps.externalEntityRepository.findByApiKeyHash).mockResolvedValueOnce(entity);

    const response = await server.inject({
      method: 'GET',
      url: '/api/categories',
      headers: { authorization: ENTITY_AUTH_HEADER },
    });

    // Entity key won't match admin key hashes
    expect(response.statusCode).toBe(401);
  });
});
