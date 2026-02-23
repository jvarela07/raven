import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase } from './setup.js';
import { PostgresExternalEntityRepository } from '../repositories/postgres-external-entity-repository.js';
import { PostgresCategoryRepository } from '../repositories/postgres-category-repository.js';
import {
  buildCreateExternalEntityInput,
  buildCreateCategoryInput,
} from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createExternalEntityId } from '../../../shared/types/index.js';
import { ExternalEntityNotFoundError } from '../../../shared/errors/index.js';

describe('PostgresExternalEntityRepository', () => {
  let repo: PostgresExternalEntityRepository;
  let categoryRepo: PostgresCategoryRepository;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    repo = new PostgresExternalEntityRepository(db, logger);
    categoryRepo = new PostgresCategoryRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  it('should create and retrieve an external entity', async () => {
    const input = buildCreateExternalEntityInput();
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.name).toBe(input.name);
    expect(created.apiKeyHash).toBe(input.apiKeyHash);
    expect(created.webhookUrl).toBe('https://webhook.example.com/hook');
    expect(created.isActive).toBe(true);

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.name).toBe(input.name);
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(
      createExternalEntityId('00000000-0000-0000-0000-000000000000'),
    );
    expect(found).toBeNull();
  });

  it('should find by API key hash', async () => {
    const input = buildCreateExternalEntityInput({ apiKeyHash: 'unique-hash-123' });
    await repo.create(input);

    const found = await repo.findByApiKeyHash('unique-hash-123');
    expect(found).not.toBeNull();
    expect(found!.apiKeyHash).toBe('unique-hash-123');
  });

  it('should return null for non-existent API key hash', async () => {
    const found = await repo.findByApiKeyHash('nonexistent-hash');
    expect(found).toBeNull();
  });

  it('should find all entities', async () => {
    await repo.create(buildCreateExternalEntityInput());
    await repo.create(buildCreateExternalEntityInput());

    const all = await repo.findAll();
    expect(all).toHaveLength(2);
  });

  it('should update an entity', async () => {
    const created = await repo.create(buildCreateExternalEntityInput());
    const updated = await repo.update(created.id, {
      name: 'Updated Entity',
      isActive: false,
    });

    expect(updated.name).toBe('Updated Entity');
    expect(updated.isActive).toBe(false);
  });

  it('should throw ExternalEntityNotFoundError when updating non-existent entity', async () => {
    const fakeId = createExternalEntityId('00000000-0000-0000-0000-000000000000');
    await expect(repo.update(fakeId, { name: 'Nope' })).rejects.toThrow(
      ExternalEntityNotFoundError,
    );
  });

  it('should delete an entity', async () => {
    const created = await repo.create(buildCreateExternalEntityInput());
    await repo.delete(created.id);

    const found = await repo.findById(created.id);
    expect(found).toBeNull();
  });

  it('should set category access (create new)', async () => {
    const entity = await repo.create(buildCreateExternalEntityInput());
    const category = await categoryRepo.create(buildCreateCategoryInput());

    const access = await repo.setCategoryAccess(
      entity.id,
      category.id,
      'RELEASED',
      'admin',
    );

    expect(access.categoryId).toBe(category.id);
    expect(access.externalEntityId).toBe(entity.id);
    expect(access.status).toBe('RELEASED');
    expect(access.updatedBy).toBe('admin');
  });

  it('should set category access (upsert existing)', async () => {
    const entity = await repo.create(buildCreateExternalEntityInput());
    const category = await categoryRepo.create(buildCreateCategoryInput());

    await repo.setCategoryAccess(entity.id, category.id, 'HELD', 'admin');
    const updated = await repo.setCategoryAccess(
      entity.id,
      category.id,
      'RELEASED',
      'admin2',
    );

    expect(updated.status).toBe('RELEASED');
    expect(updated.updatedBy).toBe('admin2');
  });

  it('should get category access for an entity', async () => {
    const entity = await repo.create(buildCreateExternalEntityInput());
    const cat1 = await categoryRepo.create(buildCreateCategoryInput());
    const cat2 = await categoryRepo.create(buildCreateCategoryInput());

    await repo.setCategoryAccess(entity.id, cat1.id, 'RELEASED', 'admin');
    await repo.setCategoryAccess(entity.id, cat2.id, 'HELD', 'admin');

    const access = await repo.getCategoryAccess(entity.id);
    expect(access).toHaveLength(2);
  });

  it('should get released category IDs', async () => {
    const entity = await repo.create(buildCreateExternalEntityInput());
    const cat1 = await categoryRepo.create(buildCreateCategoryInput());
    const cat2 = await categoryRepo.create(buildCreateCategoryInput());
    const cat3 = await categoryRepo.create(buildCreateCategoryInput());

    await repo.setCategoryAccess(entity.id, cat1.id, 'RELEASED', 'admin');
    await repo.setCategoryAccess(entity.id, cat2.id, 'HELD', 'admin');
    await repo.setCategoryAccess(entity.id, cat3.id, 'RELEASED', 'admin');

    const released = await repo.getReleasedCategoryIds(entity.id);
    expect(released).toHaveLength(2);
    expect(released).toContain(cat1.id);
    expect(released).toContain(cat3.id);
  });

  it('should return empty array when no categories released', async () => {
    const entity = await repo.create(buildCreateExternalEntityInput());
    const released = await repo.getReleasedCategoryIds(entity.id);
    expect(released).toHaveLength(0);
  });
});
