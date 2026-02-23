import type { CategoryId } from '../../shared/types/index.js';

export interface Category {
  readonly id: CategoryId;
  readonly name: string;
  readonly description: string | null;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateCategoryInput {
  readonly name: string;
  readonly description?: string;
  readonly metadata?: Record<string, unknown>;
}

export interface UpdateCategoryInput {
  readonly name?: string;
  readonly description?: string;
  readonly metadata?: Record<string, unknown>;
}
