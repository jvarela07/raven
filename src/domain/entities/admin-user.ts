import type { AdminUserId } from '../../shared/types/index.js';
import type { AdminRole } from '../value-objects/index.js';

export interface AdminUser {
  readonly id: AdminUserId;
  readonly username: string;
  readonly passwordHash: string;
  readonly role: AdminRole;
  readonly isActive: boolean;
  readonly lastLoginAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CreateAdminUserInput {
  readonly username: string;
  readonly role: AdminRole;
}

export interface UpdateAdminUserInput {
  readonly username?: string;
  readonly role?: AdminRole;
  readonly isActive?: boolean;
}
