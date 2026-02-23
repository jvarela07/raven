import type { ExternalEntityId, CategoryId } from '../../shared/types/index.js';
import type { ExternalEntity, CreateExternalEntityInput, UpdateExternalEntityInput } from '../entities/index.js';
import type { AccessStatus } from '../value-objects/index.js';
import type { CategoryEntityAccess } from '../entities/index.js';

export interface ExternalEntityRepository {
  findById(id: ExternalEntityId): Promise<ExternalEntity | null>;
  findByApiKeyHash(apiKeyHash: string): Promise<ExternalEntity | null>;
  findAll(): Promise<ReadonlyArray<ExternalEntity>>;
  create(input: CreateExternalEntityInput & { apiKeyHash: string }): Promise<ExternalEntity>;
  update(id: ExternalEntityId, input: UpdateExternalEntityInput): Promise<ExternalEntity>;
  delete(id: ExternalEntityId): Promise<void>;
  setCategoryAccess(entityId: ExternalEntityId, categoryId: CategoryId, status: AccessStatus, updatedBy: string): Promise<CategoryEntityAccess>;
  getCategoryAccess(entityId: ExternalEntityId): Promise<ReadonlyArray<CategoryEntityAccess>>;
  getReleasedCategoryIds(entityId: ExternalEntityId): Promise<ReadonlyArray<CategoryId>>;
}
