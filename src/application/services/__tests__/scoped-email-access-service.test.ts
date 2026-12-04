import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ScopedEmailAccessService } from '../scoped-email-access-service.js';
import type { AccessResolver } from '../../../domain/services/index.js';
import type {
  CategoryRepository,
  ExternalEntityRepository,
  ChildEmailRepository,
  IngestedEmailRepository,
} from '../../../domain/repositories/index.js';
import type { ExternalEntity, ChildEmail, IngestedEmail } from '../../../domain/entities/index.js';
import type {
  ExternalEntityId,
  ChildEmailId,
  CategoryId,
  IngestedEmailId,
} from '../../../shared/types/index.js';
import type { Logger } from '../../../shared/logger/index.js';
import {
  ExternalEntityNotFoundError,
  AccessDeniedError,
  IngestedEmailNotFoundError,
} from '../../../shared/errors/index.js';
import { EmailAddress } from '../../../domain/value-objects/index.js';

// --- Constants ---

const ENTITY_ID = 'entity-1' as ExternalEntityId;
const CHILD_EMAIL_ID_1 = 'child-1' as ChildEmailId;
const CHILD_EMAIL_ID_2 = 'child-2' as ChildEmailId;
const CATEGORY_ID_1 = 'cat-1' as CategoryId;
const CATEGORY_ID_2 = 'cat-2' as CategoryId;
const EMAIL_ID_1 = 'email-1' as IngestedEmailId;

// --- Factory helpers ---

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

function buildEntity(overrides: Partial<ExternalEntity> = {}): ExternalEntity {
  return {
    id: ENTITY_ID,
    name: 'Test Entity',
    apiKeyHash: 'hash-abc',
    webhookUrl: null,
    contactInfo: null,
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

function buildChildEmail(overrides: Partial<ChildEmail> = {}): ChildEmail {
  return {
    id: CHILD_EMAIL_ID_1,
    address: EmailAddress.create('child1@example.com'),
    displayName: null,
    notes: null,
    imapAccountId: 'acc-1' as any,
    isActive: true,
    createdAt: new Date('2025-01-01'),
    updatedAt: new Date('2025-01-01'),
    ...overrides,
  };
}

function buildIngestedEmail(overrides: Partial<IngestedEmail> = {}): IngestedEmail {
  return {
    id: EMAIL_ID_1,
    imapAccountId: 'acc-1' as any,
    childEmailId: CHILD_EMAIL_ID_1,
    messageId: '<test-001@example.com>',
    subject: 'Test Subject',
    sender: 'sender@example.com',
    recipients: ['recipient@example.com'],
    dateReceived: new Date('2025-06-01'),
    bodyText: 'Hello',
    bodyHtml: null,
    attachmentsRef: [],
    headers: {},
    rawSource: null,
    ingestedAt: new Date('2025-06-01'),
    deletedFromImapAt: null,
    ...overrides,
  };
}

// --- Test suite ---

describe('ScopedEmailAccessService', () => {
  let service: ScopedEmailAccessService;
  let accessResolver: AccessResolver;
  let categoryRepo: CategoryRepository;
  let entityRepo: ExternalEntityRepository;
  let childEmailRepo: ChildEmailRepository;
  let ingestedEmailRepo: IngestedEmailRepository;
  let logger: Logger;

  beforeEach(() => {
    logger = createMockLogger();

    accessResolver = {
      canAccess: vi.fn(),
    } as unknown as AccessResolver;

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
    } as CategoryRepository;

    entityRepo = {
      findById: vi.fn(),
      findByApiKeyHash: vi.fn(),
      findAll: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      setCategoryAccess: vi.fn(),
      getCategoryAccess: vi.fn(),
      getReleasedCategoryIds: vi.fn(),
    } as ExternalEntityRepository;

    childEmailRepo = {
      findById: vi.fn(),
      findAll: vi.fn(),
      findByAddress: vi.fn(),
      findByImapAccount: vi.fn(),
      findOrCreateByAddress: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    } as ChildEmailRepository;

    ingestedEmailRepo = {
      findById: vi.fn(),
      findByMessageId: vi.fn(),
      search: vi.fn(),
      create: vi.fn(),
      markDeletedFromImap: vi.fn(),
      delete: vi.fn(),
      countByChildEmail: vi.fn(),
      deleteExpiredEmails: vi.fn().mockResolvedValue(0),
    } as IngestedEmailRepository;

    service = new ScopedEmailAccessService(
      accessResolver,
      categoryRepo,
      entityRepo,
      childEmailRepo,
      ingestedEmailRepo,
      logger,
    );
  });

  // -------------------------------------------------------
  // getAccessibleChildEmails
  // -------------------------------------------------------

  describe('getAccessibleChildEmails', () => {
    it('should return accessible child emails for entity with released categories', async () => {
      const childEmail1 = buildChildEmail({ id: CHILD_EMAIL_ID_1 });
      const childEmail2 = buildChildEmail({
        id: CHILD_EMAIL_ID_2,
        address: EmailAddress.create('child2@example.com'),
      });

      vi.mocked(entityRepo.findById).mockResolvedValue(buildEntity());
      vi.mocked(entityRepo.getReleasedCategoryIds).mockResolvedValue([CATEGORY_ID_1, CATEGORY_ID_2]);
      vi.mocked(categoryRepo.getChildEmailIds)
        .mockResolvedValueOnce([CHILD_EMAIL_ID_1])
        .mockResolvedValueOnce([CHILD_EMAIL_ID_2]);
      vi.mocked(accessResolver.canAccess).mockResolvedValue(true);
      vi.mocked(childEmailRepo.findById)
        .mockResolvedValueOnce(childEmail1)
        .mockResolvedValueOnce(childEmail2);

      const result = await service.getAccessibleChildEmails(ENTITY_ID);

      expect(result).toHaveLength(2);
      expect(result[0]?.id).toBe(CHILD_EMAIL_ID_1);
      expect(result[1]?.id).toBe(CHILD_EMAIL_ID_2);
      expect(entityRepo.findById).toHaveBeenCalledWith(ENTITY_ID);
      expect(entityRepo.getReleasedCategoryIds).toHaveBeenCalledWith(ENTITY_ID);
      expect(accessResolver.canAccess).toHaveBeenCalledTimes(2);
    });

    it('should return empty array when entity has no released categories', async () => {
      vi.mocked(entityRepo.findById).mockResolvedValue(buildEntity());
      vi.mocked(entityRepo.getReleasedCategoryIds).mockResolvedValue([]);

      const result = await service.getAccessibleChildEmails(ENTITY_ID);

      expect(result).toEqual([]);
      expect(categoryRepo.getChildEmailIds).not.toHaveBeenCalled();
    });

    it('should throw ExternalEntityNotFoundError for non-existent entity', async () => {
      vi.mocked(entityRepo.findById).mockResolvedValue(null);

      await expect(
        service.getAccessibleChildEmails('nonexistent' as ExternalEntityId),
      ).rejects.toThrow(ExternalEntityNotFoundError);
    });

    it('should throw AccessDeniedError when entity is inactive', async () => {
      vi.mocked(entityRepo.findById).mockResolvedValue(buildEntity({ isActive: false }));

      await expect(service.getAccessibleChildEmails(ENTITY_ID)).rejects.toThrow(
        AccessDeniedError,
      );
    });
  });

  // -------------------------------------------------------
  // searchEmails
  // -------------------------------------------------------

  describe('searchEmails', () => {
    function setupAccessibleChildEmails(): void {
      const childEmail1 = buildChildEmail({ id: CHILD_EMAIL_ID_1 });
      vi.mocked(entityRepo.findById).mockResolvedValue(buildEntity());
      vi.mocked(entityRepo.getReleasedCategoryIds).mockResolvedValue([CATEGORY_ID_1]);
      vi.mocked(categoryRepo.getChildEmailIds).mockResolvedValue([CHILD_EMAIL_ID_1]);
      vi.mocked(accessResolver.canAccess).mockResolvedValue(true);
      vi.mocked(childEmailRepo.findById).mockResolvedValue(childEmail1);
    }

    it('should search emails scoped to accessible child emails only', async () => {
      setupAccessibleChildEmails();
      const email = buildIngestedEmail();
      vi.mocked(ingestedEmailRepo.search).mockResolvedValue([email]);

      const result = await service.searchEmails(ENTITY_ID, {});

      expect(result.emails).toHaveLength(1);
      expect(result.emails[0]?.id).toBe(EMAIL_ID_1);
      expect(result.accessibleChildEmailIds).toEqual([CHILD_EMAIL_ID_1]);
      expect(ingestedEmailRepo.search).toHaveBeenCalledWith(
        expect.objectContaining({
          childEmailIds: [CHILD_EMAIL_ID_1],
        }),
      );
    });

    it('should throw AccessDeniedError when querying inaccessible child email', async () => {
      setupAccessibleChildEmails();

      const inaccessibleId = 'child-999' as ChildEmailId;

      await expect(
        service.searchEmails(ENTITY_ID, { childEmailId: inaccessibleId }),
      ).rejects.toThrow(AccessDeniedError);

      expect(ingestedEmailRepo.search).not.toHaveBeenCalled();
    });

    it('should return empty results when no emails match', async () => {
      setupAccessibleChildEmails();
      vi.mocked(ingestedEmailRepo.search).mockResolvedValue([]);

      const result = await service.searchEmails(ENTITY_ID, {});

      expect(result.emails).toEqual([]);
      expect(result.accessibleChildEmailIds).toEqual([CHILD_EMAIL_ID_1]);
    });

    it('should pass through date range and keyword filters to search', async () => {
      setupAccessibleChildEmails();
      vi.mocked(ingestedEmailRepo.search).mockResolvedValue([]);

      const dateFrom = new Date('2025-01-01');
      const dateTo = new Date('2025-06-30');

      await service.searchEmails(ENTITY_ID, {
        dateFrom,
        dateTo,
        keyword: 'invoice',
        limit: 25,
        offset: 10,
      });

      expect(ingestedEmailRepo.search).toHaveBeenCalledWith({
        childEmailIds: [CHILD_EMAIL_ID_1],
        dateFrom,
        dateTo,
        keyword: 'invoice',
        limit: 25,
        offset: 10,
      });
    });
  });

  // -------------------------------------------------------
  // getEmail
  // -------------------------------------------------------

  describe('getEmail', () => {
    it('should get a single email if entity has access', async () => {
      const email = buildIngestedEmail();
      vi.mocked(ingestedEmailRepo.findById).mockResolvedValue(email);
      vi.mocked(accessResolver.canAccess).mockResolvedValue(true);

      const result = await service.getEmail(ENTITY_ID, EMAIL_ID_1);

      expect(result).toEqual(email);
      expect(ingestedEmailRepo.findById).toHaveBeenCalledWith(EMAIL_ID_1);
      expect(accessResolver.canAccess).toHaveBeenCalledWith(ENTITY_ID, CHILD_EMAIL_ID_1);
    });

    it('should throw AccessDeniedError when getting email outside entity scope', async () => {
      const email = buildIngestedEmail();
      vi.mocked(ingestedEmailRepo.findById).mockResolvedValue(email);
      vi.mocked(accessResolver.canAccess).mockResolvedValue(false);

      await expect(service.getEmail(ENTITY_ID, EMAIL_ID_1)).rejects.toThrow(AccessDeniedError);
    });

    it('should throw IngestedEmailNotFoundError for non-existent email', async () => {
      vi.mocked(ingestedEmailRepo.findById).mockResolvedValue(null);

      await expect(
        service.getEmail(ENTITY_ID, 'nonexistent' as IngestedEmailId),
      ).rejects.toThrow(IngestedEmailNotFoundError);

      expect(accessResolver.canAccess).not.toHaveBeenCalled();
    });
  });
});
