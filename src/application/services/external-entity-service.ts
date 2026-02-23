import type { ExternalEntityRepository } from '../../domain/repositories/index.js';
import type { CategoryRepository } from '../../domain/repositories/index.js';
import type { AuditLogRepository } from '../../domain/repositories/index.js';
import type { ApiKeyHashService } from '../ports/index.js';
import type { EventBus } from '../../domain/events/index.js';
import { createAccessStatusChangedEvent } from '../../domain/events/index.js';
import type {
  ExternalEntity,
  CreateExternalEntityInput,
  UpdateExternalEntityInput,
  CategoryEntityAccess,
} from '../../domain/entities/index.js';
import { AccessStatus } from '../../domain/value-objects/index.js';
import type { ExternalEntityId, CategoryId, CorrelationId } from '../../shared/types/index.js';
import {
  ExternalEntityNotFoundError,
  CategoryNotFoundError,
} from '../../shared/errors/index.js';
import type { Logger } from '../../shared/logger/index.js';

export interface CreateExternalEntityResult {
  readonly entity: ExternalEntity;
  readonly plaintextApiKey: string;
}

export class ExternalEntityService {
  private readonly logger: Logger;

  constructor(
    private readonly externalEntityRepository: ExternalEntityRepository,
    private readonly categoryRepository: CategoryRepository,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly apiKeyHashService: ApiKeyHashService,
    private readonly eventBus: EventBus,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'ExternalEntityService' });
  }

  async createEntity(input: CreateExternalEntityInput): Promise<CreateExternalEntityResult> {
    const plaintextApiKey = this.apiKeyHashService.generateApiKey();
    const apiKeyHash = this.apiKeyHashService.hashApiKey(plaintextApiKey);

    const entity = await this.externalEntityRepository.create({
      ...input,
      apiKeyHash,
    });

    this.logger.info('External entity created', { entityId: entity.id, name: entity.name });

    return { entity, plaintextApiKey };
  }

  async getEntity(id: ExternalEntityId): Promise<ExternalEntity> {
    const entity = await this.externalEntityRepository.findById(id);
    if (!entity) throw new ExternalEntityNotFoundError(id);
    return entity;
  }

  async listEntities(): Promise<ReadonlyArray<ExternalEntity>> {
    return this.externalEntityRepository.findAll();
  }

  async updateEntity(
    id: ExternalEntityId,
    input: UpdateExternalEntityInput,
  ): Promise<ExternalEntity> {
    const entity = await this.externalEntityRepository.update(id, input);
    this.logger.info('External entity updated', { entityId: id });
    return entity;
  }

  async deleteEntity(id: ExternalEntityId): Promise<void> {
    await this.externalEntityRepository.delete(id);
    this.logger.info('External entity deleted', { entityId: id });
  }

  async setCategoryAccess(
    entityId: ExternalEntityId,
    categoryId: CategoryId,
    status: AccessStatus,
    changedBy: string,
    correlationId: CorrelationId,
  ): Promise<CategoryEntityAccess> {
    const entity = await this.externalEntityRepository.findById(entityId);
    if (!entity) throw new ExternalEntityNotFoundError(entityId);

    const category = await this.categoryRepository.findById(categoryId);
    if (!category) throw new CategoryNotFoundError(categoryId);

    const currentAccess = await this.externalEntityRepository.getCategoryAccess(entityId);
    const previousEntry = currentAccess.find((a) => a.categoryId === categoryId);
    const previousStatus = previousEntry?.status ?? null;

    const access = await this.externalEntityRepository.setCategoryAccess(
      entityId,
      categoryId,
      status,
      changedBy,
    );

    await this.auditLogRepository.create({
      actor: changedBy,
      action: 'ACCESS_STATUS_CHANGED',
      resourceType: 'CategoryEntityAccess',
      resourceId: `${entityId}:${categoryId}`,
      previousValue: previousStatus ? { status: previousStatus } : null,
      newValue: { status },
    });

    if (previousStatus !== status) {
      const event = createAccessStatusChangedEvent(
        categoryId,
        entityId,
        previousStatus ?? AccessStatus.HELD,
        status,
        changedBy,
        correlationId,
      );
      await this.eventBus.publish(event);

      this.logger.info('Access status changed', {
        entityId,
        categoryId,
        previousStatus,
        newStatus: status,
        changedBy,
        correlationId,
      });
    }

    return access;
  }

  async getCategoryAccess(
    entityId: ExternalEntityId,
  ): Promise<ReadonlyArray<CategoryEntityAccess>> {
    return this.externalEntityRepository.getCategoryAccess(entityId);
  }
}
