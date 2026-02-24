import type { AdminSessionId, AdminUserId } from '../../shared/types/index.js';

export interface AdminSession {
  readonly id: AdminSessionId;
  readonly adminUserId: AdminUserId;
  readonly tokenHash: string;
  readonly expiresAt: Date;
  readonly createdAt: Date;
  readonly lastAccessedAt: Date;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
}
