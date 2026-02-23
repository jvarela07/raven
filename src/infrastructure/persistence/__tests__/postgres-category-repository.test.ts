import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { setupTestDatabase, teardownTestDatabase, cleanDatabase } from './setup.js';
import { PostgresImapAccountRepository } from '../repositories/postgres-imap-account-repository.js';
import { PostgresChildEmailRepository } from '../repositories/postgres-child-email-repository.js';
import { PostgresCategoryRepository } from '../repositories/postgres-category-repository.js';
import {
  buildCreateImapAccountInput,
  buildCreateChildEmailInput,
  buildCreateCategoryInput,
} from './test-factories.js';
import { createLogger } from '../../../shared/logger/index.js';
import { createCategoryId } from '../../../shared/types/index.js';
import { CategoryNotFoundError } from '../../../shared/errors/index.js';
import type { ImapAccountId } from '../../../shared/types/index.js';

describe('PostgresCategoryRepository', () => {
  let imapRepo: PostgresImapAccountRepository;
  let childRepo: PostgresChildEmailRepository;
  let repo: PostgresCategoryRepository;
  let accountId: ImapAccountId;

  beforeAll(async () => {
    const { db } = await setupTestDatabase();
    const logger = createLogger({ level: 'error', service: 'test' });
    imapRepo = new PostgresImapAccountRepository(db, logger);
    childRepo = new PostgresChildEmailRepository(db, logger);
    repo = new PostgresCategoryRepository(db, logger);
  }, 60_000);

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(async () => {
    await cleanDatabase();
    const account = await imapRepo.create(buildCreateImapAccountInput());
    accountId = account.id;
  });

  it('should create and retrieve a category', async () => {
    const input = buildCreateCategoryInput();
    const created = await repo.create(input);

    expect(created.id).toBeDefined();
    expect(created.name).toBe(input.name);
    expect(created.description).toBe('A test category');
    expect(created.metadata).toEqual({ source: 'test' });

    const found = await repo.findById(created.id);
    expect(found).not.toBeNull();
    expect(found!.name).toBe(input.name);
  });

  it('should return null for non-existent ID', async () => {
    const found = await repo.findById(createCategoryId('00000000-0000-0000-0000-000000000000'));
    expect(found).toBeNull();
  });

  it('should find all categories', async () => {
    await repo.create(buildCreateCategoryInput());
    await repo.create(buildCreateCategoryInput());

    const all = await repo.findAll();
    expect(all).toHaveLength(2);
  });

  it('should update a category', async () => {
    const created = await repo.create(buildCreateCategoryInput());
    const updated = await repo.update(created.id, {
      name: 'Updated Name',
      description: 'Updated desc',
      metadata: { updated: true },
    });

    expect(updated.name).toBe('Updated Name');
    expect(updated.description).toBe('Updated desc');
    expect(updated.metadata).toEqual({ updated: true });
  });

  it('should throw CategoryNotFoundError when updating non-existent category', async () => {
    const fakeId = createCategoryId('00000000-0000-0000-0000-000000000000');
    await expect(repo.update(fakeId, { name: 'Nope' })).rejects.toThrow(
      CategoryNotFoundError,
    );
  });

  it('should delete a category', async () => {
    const created = await repo.create(buildCreateCategoryInput());
    await repo.delete(created.id);

    const found = await repo.findById(created.id);
    expect(found).toBeNull();
  });

  it('should add child emails to a category', async () => {
    const category = await repo.create(buildCreateCategoryInput());
    const child1 = await childRepo.create(buildCreateChildEmailInput(accountId));
    const child2 = await childRepo.create(buildCreateChildEmailInput(accountId));

    await repo.addChildEmails(category.id, [child1.id, child2.id]);

    const childIds = await repo.getChildEmailIds(category.id);
    expect(childIds).toHaveLength(2);
    expect(childIds).toContain(child1.id);
    expect(childIds).toContain(child2.id);
  });

  it('should be idempotent when adding child emails', async () => {
    const category = await repo.create(buildCreateCategoryInput());
    const child = await childRepo.create(buildCreateChildEmailInput(accountId));

    await repo.addChildEmails(category.id, [child.id]);
    await repo.addChildEmails(category.id, [child.id]);

    const childIds = await repo.getChildEmailIds(category.id);
    expect(childIds).toHaveLength(1);
  });

  it('should remove child emails from a category', async () => {
    const category = await repo.create(buildCreateCategoryInput());
    const child1 = await childRepo.create(buildCreateChildEmailInput(accountId));
    const child2 = await childRepo.create(buildCreateChildEmailInput(accountId));

    await repo.addChildEmails(category.id, [child1.id, child2.id]);
    await repo.removeChildEmails(category.id, [child1.id]);

    const childIds = await repo.getChildEmailIds(category.id);
    expect(childIds).toHaveLength(1);
    expect(childIds[0]).toBe(child2.id);
  });

  it('should return empty array when no child emails assigned', async () => {
    const category = await repo.create(buildCreateCategoryInput());

    const childIds = await repo.getChildEmailIds(category.id);
    expect(childIds).toHaveLength(0);
  });

  it('should find categories by child email', async () => {
    const cat1 = await repo.create(buildCreateCategoryInput());
    const cat2 = await repo.create(buildCreateCategoryInput());
    const child = await childRepo.create(buildCreateChildEmailInput(accountId));

    await repo.addChildEmails(cat1.id, [child.id]);
    await repo.addChildEmails(cat2.id, [child.id]);

    const categories = await repo.findByChildEmail(child.id);
    expect(categories).toHaveLength(2);
    const names = categories.map((c) => c.name);
    expect(names).toContain(cat1.name);
    expect(names).toContain(cat2.name);
  });

  it('should handle empty array in addChildEmails', async () => {
    const category = await repo.create(buildCreateCategoryInput());
    await repo.addChildEmails(category.id, []);

    const childIds = await repo.getChildEmailIds(category.id);
    expect(childIds).toHaveLength(0);
  });

  it('should handle empty array in removeChildEmails', async () => {
    const category = await repo.create(buildCreateCategoryInput());
    await repo.removeChildEmails(category.id, []);

    const childIds = await repo.getChildEmailIds(category.id);
    expect(childIds).toHaveLength(0);
  });
});
