import type { AdminSessionId, AdminUserId } from '../../shared/types/index.js';
import type { AdminSession } from '../entities/index.js';

export interface CreateAdminSessionInput {
  readonly adminUserId: AdminUserId;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}

export interface AdminSessionRepository {
  findByTokenHash(tokenHash: string): Promise<AdminSession | null>;
  create(input: CreateAdminSessionInput): Promise<AdminSession>;
  updateLastAccessed(id: AdminSessionId): Promise<void>;
  delete(id: AdminSessionId): Promise<void>;
  deleteByUserId(userId: AdminUserId): Promise<void>;
  deleteExpired(): Promise<number>;
}
