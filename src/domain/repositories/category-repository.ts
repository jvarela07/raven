import type { CategoryId, ChildEmailId } from '../../shared/types/index.js';
import type { Category, CreateCategoryInput, UpdateCategoryInput } from '../entities/index.js';

export interface CategoryRepository {
  findById(id: CategoryId): Promise<Category | null>;
  findAll(): Promise<ReadonlyArray<Category>>;
  findByChildEmail(childEmailId: ChildEmailId): Promise<ReadonlyArray<Category>>;
  create(input: CreateCategoryInput): Promise<Category>;
  update(id: CategoryId, input: UpdateCategoryInput): Promise<Category>;
  delete(id: CategoryId): Promise<void>;
  addChildEmails(categoryId: CategoryId, childEmailIds: ReadonlyArray<ChildEmailId>): Promise<void>;
  removeChildEmails(categoryId: CategoryId, childEmailIds: ReadonlyArray<ChildEmailId>): Promise<void>;
  getChildEmailIds(categoryId: CategoryId): Promise<ReadonlyArray<ChildEmailId>>;
}
