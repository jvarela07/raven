import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CategoryService } from '../category-service.js';
import type { CategoryRepository, ChildEmailRepository } from '../../../domain/repositories/index.js';
import type { Category, ChildEmail } from '../../../domain/entities/index.js';
import type { CategoryId, ChildEmailId, ImapAccountId } from '../../../shared/types/index.js';
import type { Logger } from '../../../shared/logger/index.js';
import { CategoryNotFoundError } from '../../../shared/errors/index.js';
import { EmailAddress } from '../../../domain/value-objects/index.js';

// ── helpers ──────────────────────────────────────────────────────────

function createMockLogger(): Logger {
  const logger: Logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
  return logger;
}

function createCategory(overrides: Partial<Category> = {}): Category {
  return {
    id: 'cat-1' as CategoryId,
    name: 'Test Category',
    description: 'A test category',
    metadata: {},
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

function createChildEmail(overrides: Partial<ChildEmail> = {}): ChildEmail {
  return {
    id: 'child-1' as ChildEmailId,
    address: EmailAddress.create('test@example.com'),
    displayName: 'Test Child',
    notes: null,
    imapAccountId: 'imap-1' as ImapAccountId,
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

// ── suite ────────────────────────────────────────────────────────────

describe('CategoryService', () => {
  let service: CategoryService;
  let categoryRepo: CategoryRepository;
  let childEmailRepo: ChildEmailRepository;
  let logger: Logger;

  beforeEach(() => {
    categoryRepo = {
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

    childEmailRepo = {
      findById: vi.fn(),
      findAll: vi.fn(),
      findByAddress: vi.fn(),
      findByImapAccount: vi.fn(),
      findOrCreateByAddress: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    };

    logger = createMockLogger();
    service = new CategoryService(categoryRepo, childEmailRepo, logger);
  });

  // ── createCategory ──────────────────────────────────────────────

  it('should create a category', async () => {
    const input = { name: 'Schools', description: 'School-related emails' };
    const expected = createCategory({ name: 'Schools', description: 'School-related emails' });

    vi.mocked(categoryRepo.create).mockResolvedValue(expected);

    const result = await service.createCategory(input);

    expect(categoryRepo.create).toHaveBeenCalledWith(input);
    expect(result).toEqual(expected);
    expect(logger.info).toHaveBeenCalledWith('Category created', {
      categoryId: expected.id,
      name: expected.name,
    });
  });

  // ── getCategory ─────────────────────────────────────────────────

  it('should get a category by ID', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);

    const result = await service.getCategory('cat-1' as CategoryId);

    expect(categoryRepo.findById).toHaveBeenCalledWith('cat-1');
    expect(result).toEqual(category);
  });

  it('should throw CategoryNotFoundError when getting non-existent category', async () => {
    vi.mocked(categoryRepo.findById).mockResolvedValue(null);

    await expect(service.getCategory('cat-missing' as CategoryId)).rejects.toThrow(
      CategoryNotFoundError,
    );
  });

  // ── listCategories ──────────────────────────────────────────────

  it('should list all categories', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId, name: 'Alpha' }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Beta' }),
    ];
    vi.mocked(categoryRepo.findAll).mockResolvedValue(categories);

    const result = await service.listCategories();

    expect(categoryRepo.findAll).toHaveBeenCalled();
    expect(result).toEqual(categories);
  });

  // ── updateCategory ──────────────────────────────────────────────

  it('should update a category', async () => {
    const updated = createCategory({ name: 'Updated Name' });
    vi.mocked(categoryRepo.update).mockResolvedValue(updated);

    const result = await service.updateCategory('cat-1' as CategoryId, { name: 'Updated Name' });

    expect(categoryRepo.update).toHaveBeenCalledWith('cat-1', { name: 'Updated Name' });
    expect(result).toEqual(updated);
    expect(logger.info).toHaveBeenCalledWith('Category updated', { categoryId: 'cat-1' });
  });

  // ── deleteCategory ──────────────────────────────────────────────

  it('should delete a category', async () => {
    vi.mocked(categoryRepo.delete).mockResolvedValue(undefined);

    await service.deleteCategory('cat-1' as CategoryId);

    expect(categoryRepo.delete).toHaveBeenCalledWith('cat-1');
    expect(logger.info).toHaveBeenCalledWith('Category deleted', { categoryId: 'cat-1' });
  });

  // ── addChildEmails ──────────────────────────────────────────────

  it('should add child emails to a category', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);
    vi.mocked(categoryRepo.addChildEmails).mockResolvedValue(undefined);

    const childIds = ['child-1' as ChildEmailId, 'child-2' as ChildEmailId];
    await service.addChildEmails('cat-1' as CategoryId, childIds);

    expect(categoryRepo.findById).toHaveBeenCalledWith('cat-1');
    expect(categoryRepo.addChildEmails).toHaveBeenCalledWith('cat-1', childIds);
    expect(logger.info).toHaveBeenCalledWith('Child emails added to category', {
      categoryId: 'cat-1',
      count: 2,
    });
  });

  it('should throw CategoryNotFoundError when adding to non-existent category', async () => {
    vi.mocked(categoryRepo.findById).mockResolvedValue(null);

    await expect(
      service.addChildEmails('cat-missing' as CategoryId, ['child-1' as ChildEmailId]),
    ).rejects.toThrow(CategoryNotFoundError);

    expect(categoryRepo.addChildEmails).not.toHaveBeenCalled();
  });

  // ── removeChildEmails ───────────────────────────────────────────

  it('should remove child emails from a category', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);
    vi.mocked(categoryRepo.removeChildEmails).mockResolvedValue(undefined);

    const childIds = ['child-1' as ChildEmailId];
    await service.removeChildEmails('cat-1' as CategoryId, childIds);

    expect(categoryRepo.findById).toHaveBeenCalledWith('cat-1');
    expect(categoryRepo.removeChildEmails).toHaveBeenCalledWith('cat-1', childIds);
    expect(logger.info).toHaveBeenCalledWith('Child emails removed from category', {
      categoryId: 'cat-1',
      count: 1,
    });
  });

  // ── addChildEmailsByImapAccount ─────────────────────────────────

  it('should bulk assign by IMAP account', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);

    const childEmails = [
      createChildEmail({ id: 'child-1' as ChildEmailId }),
      createChildEmail({ id: 'child-2' as ChildEmailId }),
    ];
    vi.mocked(childEmailRepo.findByImapAccount).mockResolvedValue(childEmails);
    vi.mocked(categoryRepo.addChildEmails).mockResolvedValue(undefined);

    const count = await service.addChildEmailsByImapAccount(
      'cat-1' as CategoryId,
      'imap-1' as ImapAccountId,
    );

    expect(count).toBe(2);
    expect(childEmailRepo.findByImapAccount).toHaveBeenCalledWith('imap-1');
    expect(categoryRepo.addChildEmails).toHaveBeenCalledWith('cat-1', ['child-1', 'child-2']);
    expect(logger.info).toHaveBeenCalledWith('Bulk assigned child emails by IMAP account', {
      categoryId: 'cat-1',
      imapAccountId: 'imap-1',
      count: 2,
    });
  });

  it('should return 0 when no child emails match IMAP account', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);
    vi.mocked(childEmailRepo.findByImapAccount).mockResolvedValue([]);

    const count = await service.addChildEmailsByImapAccount(
      'cat-1' as CategoryId,
      'imap-99' as ImapAccountId,
    );

    expect(count).toBe(0);
    expect(categoryRepo.addChildEmails).not.toHaveBeenCalled();
  });

  // ── addChildEmailsByDomainPattern ───────────────────────────────

  it('should bulk assign by domain pattern (*.example.com)', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);

    const allChildEmails = [
      createChildEmail({
        id: 'child-1' as ChildEmailId,
        address: EmailAddress.create('alice@sub.example.com'),
      }),
      createChildEmail({
        id: 'child-2' as ChildEmailId,
        address: EmailAddress.create('bob@example.com'),
      }),
      createChildEmail({
        id: 'child-3' as ChildEmailId,
        address: EmailAddress.create('carol@other.com'),
      }),
    ];
    vi.mocked(childEmailRepo.findAll).mockResolvedValue(allChildEmails);
    vi.mocked(categoryRepo.addChildEmails).mockResolvedValue(undefined);

    const count = await service.addChildEmailsByDomainPattern(
      'cat-1' as CategoryId,
      '*.example.com',
    );

    // *.example.com matches "sub.example.com" but not "example.com" (the * needs at least one char before .example.com)
    expect(count).toBe(1);
    expect(categoryRepo.addChildEmails).toHaveBeenCalledWith('cat-1', ['child-1']);
  });

  // ── addChildEmailsByAddressPattern ──────────────────────────────

  it('should bulk assign by address pattern (support-*@example.com)', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);

    const allChildEmails = [
      createChildEmail({
        id: 'child-1' as ChildEmailId,
        address: EmailAddress.create('support-1@example.com'),
      }),
      createChildEmail({
        id: 'child-2' as ChildEmailId,
        address: EmailAddress.create('support-billing@example.com'),
      }),
      createChildEmail({
        id: 'child-3' as ChildEmailId,
        address: EmailAddress.create('info@example.com'),
      }),
    ];
    vi.mocked(childEmailRepo.findAll).mockResolvedValue(allChildEmails);
    vi.mocked(categoryRepo.addChildEmails).mockResolvedValue(undefined);

    const count = await service.addChildEmailsByAddressPattern(
      'cat-1' as CategoryId,
      'support-*@example.com',
    );

    expect(count).toBe(2);
    expect(categoryRepo.addChildEmails).toHaveBeenCalledWith('cat-1', ['child-1', 'child-2']);
    expect(logger.info).toHaveBeenCalledWith('Bulk assigned child emails by address pattern', {
      categoryId: 'cat-1',
      addressPattern: 'support-*@example.com',
      count: 2,
    });
  });

  // ── getChildEmailsInCategory ────────────────────────────────────

  it('should get child emails in a category', async () => {
    const category = createCategory();
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);

    const childIds = ['child-1' as ChildEmailId, 'child-2' as ChildEmailId];
    vi.mocked(categoryRepo.getChildEmailIds).mockResolvedValue(childIds);

    const child1 = createChildEmail({ id: 'child-1' as ChildEmailId });
    const child2 = createChildEmail({ id: 'child-2' as ChildEmailId });
    vi.mocked(childEmailRepo.findById)
      .mockResolvedValueOnce(child1)
      .mockResolvedValueOnce(child2);

    const result = await service.getChildEmailsInCategory('cat-1' as CategoryId);

    expect(categoryRepo.findById).toHaveBeenCalledWith('cat-1');
    expect(categoryRepo.getChildEmailIds).toHaveBeenCalledWith('cat-1');
    expect(childEmailRepo.findById).toHaveBeenCalledTimes(2);
    expect(result).toEqual([child1, child2]);
  });

  // ── getCategoriesForChildEmail ──────────────────────────────────

  it('should get categories for a child email', async () => {
    const categories = [
      createCategory({ id: 'cat-1' as CategoryId, name: 'Alpha' }),
      createCategory({ id: 'cat-2' as CategoryId, name: 'Beta' }),
    ];
    vi.mocked(categoryRepo.findByChildEmail).mockResolvedValue(categories);

    const result = await service.getCategoriesForChildEmail('child-1' as ChildEmailId);

    expect(categoryRepo.findByChildEmail).toHaveBeenCalledWith('child-1');
    expect(result).toEqual(categories);
  });
});
