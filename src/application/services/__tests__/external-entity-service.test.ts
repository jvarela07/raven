import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ExternalEntityService } from '../external-entity-service.js';
import type { ExternalEntityRepository } from '../../../domain/repositories/index.js';
import type { CategoryRepository } from '../../../domain/repositories/index.js';
import type { AuditLogRepository } from '../../../domain/repositories/index.js';
import type { ApiKeyHashService } from '../../ports/index.js';
import type { EventBus } from '../../../domain/events/index.js';
import type {
  ExternalEntity,
  CategoryEntityAccess,
  Category,
} from '../../../domain/entities/index.js';
import { AccessStatus } from '../../../domain/value-objects/index.js';
import type { ExternalEntityId, CategoryId, CorrelationId } from '../../../shared/types/index.js';
import type { Logger } from '../../../shared/logger/index.js';
import {
  ExternalEntityNotFoundError,
  CategoryNotFoundError,
} from '../../../shared/errors/index.js';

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

function buildMockEntity(overrides?: Partial<ExternalEntity>): ExternalEntity {
  return {
    id: 'entity-1' as ExternalEntityId,
    name: 'Test Entity',
    apiKeyHash: 'hashed-key-abc',
    webhookUrl: 'https://example.com/webhook',
    contactInfo: 'admin@example.com',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function buildMockCategory(overrides?: Partial<Category>): Category {
  return {
    id: 'cat-1' as CategoryId,
    name: 'Test Category',
    description: 'A test category',
    metadata: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function buildMockAccess(overrides?: Partial<CategoryEntityAccess>): CategoryEntityAccess {
  return {
    categoryId: 'cat-1' as CategoryId,
    externalEntityId: 'entity-1' as ExternalEntityId,
    status: AccessStatus.RELEASED,
    updatedAt: new Date(),
    updatedBy: 'admin',
    ...overrides,
  };
}

describe('ExternalEntityService', () => {
  let service: ExternalEntityService;
  let entityRepo: ExternalEntityRepository;
  let categoryRepo: CategoryRepository;
  let auditLogRepo: AuditLogRepository;
  let apiKeyHashService: ApiKeyHashService;
  let eventBus: EventBus;
  let logger: Logger;

  beforeEach(() => {
    logger = createMockLogger();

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
    };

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

    auditLogRepo = {
      create: vi.fn(),
      findById: vi.fn(),
      findByResource: vi.fn(),
      findByActor: vi.fn(),
    };

    apiKeyHashService = {
      generateApiKey: vi.fn(),
      hashApiKey: vi.fn(),
      verifyApiKey: vi.fn(),
    };

    eventBus = {
      publish: vi.fn().mockResolvedValue(undefined),
      subscribe: vi.fn(),
    };

    service = new ExternalEntityService(
      entityRepo,
      categoryRepo,
      auditLogRepo,
      apiKeyHashService,
      eventBus,
      logger,
    );
  });

  it('should create entity with generated API key and return plaintext once', async () => {
    const plaintextKey = 'raven_ak_plaintext123';
    vi.mocked(apiKeyHashService.generateApiKey).mockReturnValue(plaintextKey);
    vi.mocked(apiKeyHashService.hashApiKey).mockReturnValue('hashed-key-abc');

    const createdEntity = buildMockEntity({ apiKeyHash: 'hashed-key-abc' });
    vi.mocked(entityRepo.create).mockResolvedValue(createdEntity);

    const result = await service.createEntity({
      name: 'Test Entity',
      webhookUrl: 'https://example.com/webhook',
    });

    expect(result.plaintextApiKey).toBe(plaintextKey);
    expect(result.entity).toEqual(createdEntity);
    expect(apiKeyHashService.generateApiKey).toHaveBeenCalled();
    expect(apiKeyHashService.hashApiKey).toHaveBeenCalledWith(plaintextKey);
  });

  it('should store only the hash, not plaintext key', async () => {
    const plaintextKey = 'raven_ak_plaintext123';
    vi.mocked(apiKeyHashService.generateApiKey).mockReturnValue(plaintextKey);
    vi.mocked(apiKeyHashService.hashApiKey).mockReturnValue('hashed-key-abc');

    const createdEntity = buildMockEntity({ apiKeyHash: 'hashed-key-abc' });
    vi.mocked(entityRepo.create).mockResolvedValue(createdEntity);

    await service.createEntity({
      name: 'Test Entity',
      webhookUrl: 'https://example.com/webhook',
    });

    expect(entityRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKeyHash: 'hashed-key-abc',
        name: 'Test Entity',
        webhookUrl: 'https://example.com/webhook',
      }),
    );

    const createArg = vi.mocked(entityRepo.create).mock.calls[0]?.[0];
    if (createArg === undefined) throw new Error('Expected entity creation call');
    expect(createArg).not.toHaveProperty('plaintextApiKey');
    expect(JSON.stringify(createArg)).not.toContain(plaintextKey);
  });

  it('should get an entity by ID', async () => {
    const entity = buildMockEntity();
    vi.mocked(entityRepo.findById).mockResolvedValue(entity);

    const result = await service.getEntity('entity-1' as ExternalEntityId);

    expect(result).toEqual(entity);
    expect(entityRepo.findById).toHaveBeenCalledWith('entity-1' as ExternalEntityId);
  });

  it('should throw ExternalEntityNotFoundError for non-existent entity', async () => {
    vi.mocked(entityRepo.findById).mockResolvedValue(null);

    await expect(
      service.getEntity('non-existent' as ExternalEntityId),
    ).rejects.toThrow(ExternalEntityNotFoundError);
  });

  it('should list all entities', async () => {
    const entities = [
      buildMockEntity({ id: 'entity-1' as ExternalEntityId, name: 'Entity One' }),
      buildMockEntity({ id: 'entity-2' as ExternalEntityId, name: 'Entity Two' }),
    ];
    vi.mocked(entityRepo.findAll).mockResolvedValue(entities);

    const result = await service.listEntities();

    expect(result).toEqual(entities);
    expect(entityRepo.findAll).toHaveBeenCalled();
  });

  it('should update an entity', async () => {
    const updatedEntity = buildMockEntity({ name: 'Updated Name' });
    vi.mocked(entityRepo.update).mockResolvedValue(updatedEntity);

    const result = await service.updateEntity('entity-1' as ExternalEntityId, {
      name: 'Updated Name',
    });

    expect(result).toEqual(updatedEntity);
    expect(entityRepo.update).toHaveBeenCalledWith('entity-1' as ExternalEntityId, {
      name: 'Updated Name',
    });
  });

  it('should delete an entity', async () => {
    vi.mocked(entityRepo.delete).mockResolvedValue(undefined);

    await service.deleteEntity('entity-1' as ExternalEntityId);

    expect(entityRepo.delete).toHaveBeenCalledWith('entity-1' as ExternalEntityId);
  });

  it('should set category access and create audit log entry', async () => {
    const entity = buildMockEntity();
    const category = buildMockCategory();
    const access = buildMockAccess({ status: AccessStatus.RELEASED });

    vi.mocked(entityRepo.findById).mockResolvedValue(entity);
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);
    vi.mocked(entityRepo.getCategoryAccess).mockResolvedValue([]);
    vi.mocked(entityRepo.setCategoryAccess).mockResolvedValue(access);

    const result = await service.setCategoryAccess(
      'entity-1' as ExternalEntityId,
      'cat-1' as CategoryId,
      AccessStatus.RELEASED,
      'admin',
      'corr-1' as CorrelationId,
    );

    expect(result).toEqual(access);
    expect(entityRepo.setCategoryAccess).toHaveBeenCalledWith(
      'entity-1' as ExternalEntityId,
      'cat-1' as CategoryId,
      AccessStatus.RELEASED,
      'admin',
    );
    expect(auditLogRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'admin',
        action: 'ACCESS_STATUS_CHANGED',
        resourceType: 'CategoryEntityAccess',
        resourceId: 'entity-1:cat-1',
        previousValue: null,
        newValue: { status: AccessStatus.RELEASED },
      }),
    );
  });

  it('should publish AccessStatusChangedEvent when status changes', async () => {
    const entity = buildMockEntity();
    const category = buildMockCategory();
    const previousAccess = buildMockAccess({ status: AccessStatus.HELD });
    const newAccess = buildMockAccess({ status: AccessStatus.RELEASED });

    vi.mocked(entityRepo.findById).mockResolvedValue(entity);
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);
    vi.mocked(entityRepo.getCategoryAccess).mockResolvedValue([previousAccess]);
    vi.mocked(entityRepo.setCategoryAccess).mockResolvedValue(newAccess);

    await service.setCategoryAccess(
      'entity-1' as ExternalEntityId,
      'cat-1' as CategoryId,
      AccessStatus.RELEASED,
      'admin',
      'corr-1' as CorrelationId,
    );

    expect(eventBus.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ACCESS_STATUS_CHANGED',
        categoryId: 'cat-1' as CategoryId,
        externalEntityId: 'entity-1' as ExternalEntityId,
        previousStatus: AccessStatus.HELD,
        newStatus: AccessStatus.RELEASED,
        changedBy: 'admin',
        correlationId: 'corr-1' as CorrelationId,
      }),
    );
  });

  it('should NOT publish event when status is unchanged', async () => {
    const entity = buildMockEntity();
    const category = buildMockCategory();
    const existingAccess = buildMockAccess({ status: AccessStatus.RELEASED });
    const returnedAccess = buildMockAccess({ status: AccessStatus.RELEASED });

    vi.mocked(entityRepo.findById).mockResolvedValue(entity);
    vi.mocked(categoryRepo.findById).mockResolvedValue(category);
    vi.mocked(entityRepo.getCategoryAccess).mockResolvedValue([existingAccess]);
    vi.mocked(entityRepo.setCategoryAccess).mockResolvedValue(returnedAccess);

    await service.setCategoryAccess(
      'entity-1' as ExternalEntityId,
      'cat-1' as CategoryId,
      AccessStatus.RELEASED,
      'admin',
      'corr-1' as CorrelationId,
    );

    expect(eventBus.publish).not.toHaveBeenCalled();
    // Audit log should still be created regardless
    expect(auditLogRepo.create).toHaveBeenCalled();
  });

  it('should throw ExternalEntityNotFoundError when setting access for non-existent entity', async () => {
    vi.mocked(entityRepo.findById).mockResolvedValue(null);

    await expect(
      service.setCategoryAccess(
        'non-existent' as ExternalEntityId,
        'cat-1' as CategoryId,
        AccessStatus.RELEASED,
        'admin',
        'corr-1' as CorrelationId,
      ),
    ).rejects.toThrow(ExternalEntityNotFoundError);

    expect(entityRepo.setCategoryAccess).not.toHaveBeenCalled();
    expect(auditLogRepo.create).not.toHaveBeenCalled();
  });

  it('should throw CategoryNotFoundError when setting access for non-existent category', async () => {
    const entity = buildMockEntity();
    vi.mocked(entityRepo.findById).mockResolvedValue(entity);
    vi.mocked(categoryRepo.findById).mockResolvedValue(null);

    await expect(
      service.setCategoryAccess(
        'entity-1' as ExternalEntityId,
        'non-existent' as CategoryId,
        AccessStatus.RELEASED,
        'admin',
        'corr-1' as CorrelationId,
      ),
    ).rejects.toThrow(CategoryNotFoundError);

    expect(entityRepo.setCategoryAccess).not.toHaveBeenCalled();
    expect(auditLogRepo.create).not.toHaveBeenCalled();
  });
});
