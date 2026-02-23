import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { ExternalEntity, CategoryEntityAccess } from '../../domain/entities/index.js';
import type { ExternalEntityId, CategoryId } from '../../shared/types/index.js';

const mockEntity: ExternalEntity = {
  id: 'entity-1' as ExternalEntityId,
  name: 'Test Entity',
  apiKeyHash: 'hashed_secret',
  webhookUrl: 'https://example.com/webhook',
  contactInfo: 'admin@example.com',
  isActive: true,
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
};

const mockAccess: CategoryEntityAccess = {
  categoryId: 'cat-1' as CategoryId,
  externalEntityId: 'entity-1' as ExternalEntityId,
  status: 'RELEASED',
  updatedAt: new Date('2025-01-01'),
  updatedBy: 'admin',
};

describe('External Entities API', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('POST /api/external-entities should create entity and return API key', async () => {
    vi.mocked(deps.externalEntityService.createEntity).mockResolvedValueOnce({
      entity: mockEntity,
      plaintextApiKey: 'raven_new_secret_key',
    });

    const response = await server.inject({
      method: 'POST',
      url: '/api/external-entities',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: { name: 'Test Entity', webhookUrl: 'https://example.com/webhook' },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.data.entity.name).toBe('Test Entity');
    expect(body.data.apiKey).toBe('raven_new_secret_key');
    // apiKeyHash should NOT be in the response
    expect(body.data.entity.apiKeyHash).toBeUndefined();
  });

  it('GET /api/external-entities should list entities without apiKeyHash', async () => {
    vi.mocked(deps.externalEntityService.listEntities).mockResolvedValueOnce([mockEntity]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external-entities',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].apiKeyHash).toBeUndefined();
    expect(body.data[0].name).toBe('Test Entity');
  });

  it('GET /api/external-entities/:id should return entity', async () => {
    vi.mocked(deps.externalEntityService.getEntity).mockResolvedValueOnce(mockEntity);

    const response = await server.inject({
      method: 'GET',
      url: '/api/external-entities/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.name).toBe('Test Entity');
  });

  it('DELETE /api/external-entities/:id should delete entity', async () => {
    const response = await server.inject({
      method: 'DELETE',
      url: '/api/external-entities/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(204);
  });

  it('PUT /api/external-entities/:id/categories/:categoryId/access should set access', async () => {
    vi.mocked(deps.externalEntityService.setCategoryAccess).mockResolvedValueOnce(mockAccess);

    const response = await server.inject({
      method: 'PUT',
      url: '/api/external-entities/019560a0-0000-7000-8000-000000000001/categories/019560a0-0000-7000-8000-000000000002/access',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: { status: 'RELEASED' },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.status).toBe('RELEASED');
  });

  it('PUT /api/external-entities/:id should update entity', async () => {
    const updatedEntity = { ...mockEntity, name: 'Updated' };
    vi.mocked(deps.externalEntityService.updateEntity).mockResolvedValueOnce(updatedEntity);

    const response = await server.inject({
      method: 'PUT',
      url: '/api/external-entities/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: { name: 'Updated' },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.name).toBe('Updated');
  });
});
