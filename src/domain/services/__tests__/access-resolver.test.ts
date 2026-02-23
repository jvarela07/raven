import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AccessResolver } from '../access-resolver.js';
import type { CategoryId, ExternalEntityId, ChildEmailId } from '../../../shared/types/index.js';
import type { CategoryRepository } from '../../repositories/index.js';
import type { ExternalEntityRepository } from '../../repositories/index.js';
import type { Category } from '../../entities/index.js';
import type { CategoryEntityAccess } from '../../entities/index.js';
import { AccessResolutionMode } from '../../value-objects/index.js';
import { AccessStatus } from '../../value-objects/index.js';

// --- Factory helpers ---

function createCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1' as CategoryId,
    name: 'Default Category',
    description: null,
    metadata: {},
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

function createCategoryEntityAccess(overrides: Partial<CategoryEntityAccess> = {}): CategoryEntityAccess {
  return {
    categoryId: 'cat-1' as CategoryId,
    externalEntityId: 'entity-1' as ExternalEntityId,
    status: AccessStatus.RELEASED,
    updatedAt: new Date('2025-01-01'),
    updatedBy: 'test-user',
    ...overrides,
  };
}

// --- Mock repositories ---

function createMockCategoryRepository(): CategoryRepository {
  return {
    findById: vi.fn(),
    findAll: vi.fn(),
    findByChildEmail: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    addChildEmails: vi.fn(),
    removeChildEmails: vi.fn(),
    getChildEmailIds: vi.fn(),
  };
}

function createMockExternalEntityRepository(): ExternalEntityRepository {
  return {
    findById: vi.fn(),
    findByApiKeyHash: vi.fn(),
    findAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    setCategoryAccess: vi.fn(),
    getCategoryAccess: vi.fn(),
    getReleasedCategoryIds: vi.fn(),
  };
}

// --- Constants ---

const ENTITY_ID = 'entity-1' as ExternalEntityId;
const CHILD_EMAIL_ID = 'child-email-1' as ChildEmailId;

describe('AccessResolver', () => {
  let categoryRepo: CategoryRepository;
  let externalEntityRepo: ExternalEntityRepository;

  beforeEach(() => {
    categoryRepo = createMockCategoryRepository();
    externalEntityRepo = createMockExternalEntityRepository();
  });

  it('should return true in ANY mode when at least one category is RELEASED', async () => {
    const category = createCategory({ id: 'cat-1' as CategoryId });
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue([category]);
    vi.mocked(externalEntityRepo.getCategoryAccess).mockResolvedValue([
      createCategoryEntityAccess({ categoryId: 'cat-1' as CategoryId, status: AccessStatus.RELEASED }),
    ]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ANY);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(true);
    expect(categoryRepo.findByChildEmail).toHaveBeenCalledWith(CHILD_EMAIL_ID);
    expect(externalEntityRepo.getCategoryAccess).toHaveBeenCalledWith(ENTITY_ID);
  });

  it('should return false in ANY mode when no categories are RELEASED (all HELD)', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Category 2' }),
    ];
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue(categories);
    vi.mocked(externalEntityRepo.getCategoryAccess).mockResolvedValue([
      createCategoryEntityAccess({ categoryId: 'cat-1' as CategoryId, status: AccessStatus.HELD }),
      createCategoryEntityAccess({ categoryId: 'cat-2' as CategoryId, status: AccessStatus.HELD }),
    ]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ANY);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(false);
  });

  it('should return true in ALL mode when all categories are RELEASED', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Category 2' }),
    ];
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue(categories);
    vi.mocked(externalEntityRepo.getCategoryAccess).mockResolvedValue([
      createCategoryEntityAccess({ categoryId: 'cat-1' as CategoryId, status: AccessStatus.RELEASED }),
      createCategoryEntityAccess({ categoryId: 'cat-2' as CategoryId, status: AccessStatus.RELEASED }),
    ]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ALL);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(true);
  });

  it('should return false in ALL mode when any category is HELD', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Category 2' }),
    ];
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue(categories);
    vi.mocked(externalEntityRepo.getCategoryAccess).mockResolvedValue([
      createCategoryEntityAccess({ categoryId: 'cat-1' as CategoryId, status: AccessStatus.RELEASED }),
      createCategoryEntityAccess({ categoryId: 'cat-2' as CategoryId, status: AccessStatus.HELD }),
    ]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ALL);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(false);
  });

  it('should return false in ALL mode when a category has no access entry', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Category 2' }),
    ];
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue(categories);
    // Only cat-1 has an access entry; cat-2 has none
    vi.mocked(externalEntityRepo.getCategoryAccess).mockResolvedValue([
      createCategoryEntityAccess({ categoryId: 'cat-1' as CategoryId, status: AccessStatus.RELEASED }),
    ]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ALL);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(false);
  });

  it('should return false when child email has no categories', async () => {
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue([]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ANY);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(false);
    expect(externalEntityRepo.getCategoryAccess).not.toHaveBeenCalled();
  });

  it('should return true in ANY mode with multiple categories when only one is RELEASED', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Category 2' }),
      createCategory({ id: 'cat-3' as CategoryId, name: 'Category 3' }),
    ];
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue(categories);
    vi.mocked(externalEntityRepo.getCategoryAccess).mockResolvedValue([
      createCategoryEntityAccess({ categoryId: 'cat-1' as CategoryId, status: AccessStatus.HELD }),
      createCategoryEntityAccess({ categoryId: 'cat-2' as CategoryId, status: AccessStatus.RELEASED }),
      createCategoryEntityAccess({ categoryId: 'cat-3' as CategoryId, status: AccessStatus.HELD }),
    ]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ANY);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(true);
  });

  it('should return false in ALL mode with multiple categories when one is HELD and one is RELEASED', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Category 2' }),
    ];
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue(categories);
    vi.mocked(externalEntityRepo.getCategoryAccess).mockResolvedValue([
      createCategoryEntityAccess({ categoryId: 'cat-1' as CategoryId, status: AccessStatus.HELD }),
      createCategoryEntityAccess({ categoryId: 'cat-2' as CategoryId, status: AccessStatus.RELEASED }),
    ]);

    const resolver = new AccessResolver(categoryRepo, externalEntityRepo, AccessResolutionMode.ALL);
    const result = await resolver.canAccess(ENTITY_ID, CHILD_EMAIL_ID);

    expect(result).toBe(false);
  });
});
