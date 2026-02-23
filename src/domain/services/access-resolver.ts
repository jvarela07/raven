import type { CategoryId, ExternalEntityId, ChildEmailId } from '../../shared/types/index.js';
import type { CategoryRepository } from '../repositories/index.js';
import type { ExternalEntityRepository } from '../repositories/index.js';
import { AccessResolutionMode } from '../value-objects/index.js';
import { AccessStatus } from '../value-objects/index.js';

export class AccessResolver {
  constructor(
    private readonly categoryRepository: CategoryRepository,
    private readonly externalEntityRepository: ExternalEntityRepository,
    private readonly mode: AccessResolutionMode = AccessResolutionMode.ANY,
  ) {}

  async canAccess(entityId: ExternalEntityId, childEmailId: ChildEmailId): Promise<boolean> {
    const childCategories = await this.categoryRepository.findByChildEmail(childEmailId);
    if (childCategories.length === 0) {
      return false;
    }

    const entityAccess = await this.externalEntityRepository.getCategoryAccess(entityId);
    const accessMap = new Map(entityAccess.map((a) => [a.categoryId, a.status]));

    const childCategoryIds = childCategories.map((c) => c.id);

    return this.resolveAccess(childCategoryIds, accessMap);
  }

  private resolveAccess(
    childCategoryIds: ReadonlyArray<CategoryId>,
    accessMap: ReadonlyMap<CategoryId, string>,
  ): boolean {
    switch (this.mode) {
      case AccessResolutionMode.ANY:
        return childCategoryIds.some(
          (categoryId) => accessMap.get(categoryId) === AccessStatus.RELEASED,
        );
      case AccessResolutionMode.ALL:
        return childCategoryIds.every(
          (categoryId) => accessMap.get(categoryId) === AccessStatus.RELEASED,
        );
      default: {
        const _exhaustive: never = this.mode;
        return _exhaustive;
      }
    }
  }
}
