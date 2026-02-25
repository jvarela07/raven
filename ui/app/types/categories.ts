// Re-export CategoryDto from emails.ts for convenience
export type { CategoryDto } from './emails';

// --- Create request body ---
export interface CreateCategoryInput {
  name: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

// --- Update request body (all fields optional) ---
export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

// --- Category members management ---
export interface CategoryMembersInput {
  readonly childEmailIds: string[];
}

export interface CategoryMembersResult {
  readonly added?: number;
  readonly removed?: number;
}
