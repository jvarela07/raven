import type { AdminUserId } from '../../shared/types/index.js';
import type { AdminUser, CreateAdminUserInput, UpdateAdminUserInput } from '../entities/index.js';

export interface AdminUserRepository {
  findById(id: AdminUserId): Promise<AdminUser | null>;
  findByUsername(username: string): Promise<AdminUser | null>;
  findAll(): Promise<ReadonlyArray<AdminUser>>;
  create(input: CreateAdminUserInput & { passwordHash: string }): Promise<AdminUser>;
  update(id: AdminUserId, input: UpdateAdminUserInput): Promise<AdminUser>;
  updatePassword(id: AdminUserId, passwordHash: string): Promise<void>;
  updateLastLogin(id: AdminUserId): Promise<void>;
  delete(id: AdminUserId): Promise<void>;
  count(): Promise<number>;
}
