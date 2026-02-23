import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createTestServer, ADMIN_AUTH_HEADER, type TestDeps } from './helpers.js';
import type { Category, ChildEmail } from '../../domain/entities/index.js';
import type { CategoryId, ChildEmailId, ImapAccountId } from '../../shared/types/index.js';
import { EmailAddress } from '../../domain/value-objects/index.js';

const mockCategory: Category = {
  id: 'cat-1' as CategoryId,
  name: 'Test Category',
  description: 'A test category',
  metadata: {},
  createdAt: new Date('2025-01-01'),
  updatedAt: new Date('2025-01-01'),
};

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

describe('Categories API', () => {
  let server: FastifyInstance;
  let deps: TestDeps;

  beforeAll(async () => {
    ({ server, deps } = await createTestServer());
  });

  afterAll(async () => {
    await server.close();
  });

  it('POST /api/categories should create a category', async () => {
    vi.mocked(deps.categoryService.createCategory).mockResolvedValueOnce(mockCategory);

    const response = await server.inject({
      method: 'POST',
      url: '/api/categories',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: { name: 'Test Category', description: 'A test category' },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.data.name).toBe('Test Category');
    expect(body.data.createdAt).toBe('2025-01-01T00:00:00.000Z');
  });

  it('GET /api/categories should list categories', async () => {
    vi.mocked(deps.categoryService.listCategories).mockResolvedValueOnce([mockCategory]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/categories',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].name).toBe('Test Category');
  });

  it('GET /api/categories/:id should return a category', async () => {
    vi.mocked(deps.categoryService.getCategory).mockResolvedValueOnce(mockCategory);

    const response = await server.inject({
      method: 'GET',
      url: '/api/categories/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.name).toBe('Test Category');
  });

  it('PUT /api/categories/:id should update a category', async () => {
    const updatedCategory = { ...mockCategory, name: 'Updated' };
    vi.mocked(deps.categoryService.updateCategory).mockResolvedValueOnce(updatedCategory);

    const response = await server.inject({
      method: 'PUT',
      url: '/api/categories/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: { name: 'Updated' },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.name).toBe('Updated');
  });

  it('DELETE /api/categories/:id should delete a category', async () => {
    const response = await server.inject({
      method: 'DELETE',
      url: '/api/categories/019560a0-0000-7000-8000-000000000001',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(204);
  });

  it('GET /api/categories/:id/members should list members', async () => {
    vi.mocked(deps.categoryService.getChildEmailsInCategory).mockResolvedValueOnce([mockChildEmail]);

    const response = await server.inject({
      method: 'GET',
      url: '/api/categories/019560a0-0000-7000-8000-000000000001/members',
      headers: { authorization: ADMIN_AUTH_HEADER },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].address).toBe('test@example.com');
  });

  it('POST /api/categories/:id/members should add members', async () => {
    const response = await server.inject({
      method: 'POST',
      url: '/api/categories/019560a0-0000-7000-8000-000000000001/members',
      headers: { authorization: ADMIN_AUTH_HEADER, 'content-type': 'application/json' },
      payload: { childEmailIds: ['019560a0-0000-7000-8000-000000000002'] },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data.added).toBe(1);
  });
});
