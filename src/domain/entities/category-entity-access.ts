import type { CategoryId, ExternalEntityId } from '../../shared/types/index.js';
import type { AccessStatus } from '../value-objects/index.js';

export interface CategoryEntityAccess {
  readonly categoryId: CategoryId;
  readonly externalEntityId: ExternalEntityId;
  readonly status: AccessStatus;
  readonly updatedAt: Date;
  readonly updatedBy: string;
}
