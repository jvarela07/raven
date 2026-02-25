// Re-export ChildEmailDto from emails.ts for convenience
export type { ChildEmailDto } from './emails';

// --- Bulk assign input ---
export interface BulkAssignInput {
  readonly categoryId: string;
  readonly childEmailIds: readonly string[];
}

// --- Bulk assign response ---
export interface BulkAssignResult {
  readonly assigned: number;
}
