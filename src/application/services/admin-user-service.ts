import { randomBytes } from 'node:crypto';
import type { AdminUserRepository, AdminSessionRepository } from '../../domain/repositories/index.js';
import type { AuditLogRepository } from '../../domain/repositories/index.js';
import type { PasswordHashService, ApiKeyHashService } from '../ports/index.js';
import type { AdminUser, CreateAdminUserInput, UpdateAdminUserInput } from '../../domain/entities/index.js';
import type { AdminUserId } from '../../shared/types/index.js';
import { AdminRole } from '../../domain/value-objects/index.js';
import {
  AdminUserNotFoundError,
  InvalidCredentialsError,
  SessionExpiredError,
  ValidationError,
} from '../../shared/errors/index.js';
import type { Logger } from '../../shared/logger/index.js';

export interface SessionConfig {
  readonly ttlHours: number;
  readonly cookieName: string;
  readonly cookieSecure: boolean;
}

export interface LoginResult {
  readonly token: string;
  readonly user: AdminUser;
}

export interface ValidateSessionResult {
  readonly user: AdminUser;
}

export class AdminUserService {
  private readonly logger: Logger;

  constructor(
    private readonly adminUserRepository: AdminUserRepository,
    private readonly adminSessionRepository: AdminSessionRepository,
    private readonly auditLogRepository: AuditLogRepository,
    private readonly passwordHashService: PasswordHashService,
    private readonly apiKeyHashService: ApiKeyHashService,
    private readonly sessionConfig: SessionConfig,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'AdminUserService' });
  }

  // --- User CRUD ---

  async createUser(
    input: CreateAdminUserInput,
    plainPassword: string,
    actorUsername: string,
  ): Promise<AdminUser> {
    if (plainPassword.length < 12) {
      throw new ValidationError('Password must be at least 12 characters', [
        { field: 'password', message: 'Password must be at least 12 characters' },
      ]);
    }

    const passwordHash = await this.passwordHashService.hash(plainPassword);

    const user = await this.adminUserRepository.create({
      ...input,
      passwordHash,
    });

    await this.auditLogRepository.create({
      actor: actorUsername,
      action: 'ADMIN_USER_CREATED',
      resourceType: 'AdminUser',
      resourceId: user.id,
      newValue: { username: user.username, role: user.role },
    });

    this.logger.info('Admin user created', { userId: user.id, username: user.username, role: user.role });
    return user;
  }

  async getUser(id: AdminUserId): Promise<AdminUser> {
    const user = await this.adminUserRepository.findById(id);
    if (!user) throw new AdminUserNotFoundError(id);
    return user;
  }

  async listUsers(): Promise<ReadonlyArray<AdminUser>> {
    return this.adminUserRepository.findAll();
  }

  async updateUser(
    id: AdminUserId,
    input: UpdateAdminUserInput,
    actorUsername: string,
  ): Promise<AdminUser> {
    const existing = await this.adminUserRepository.findById(id);
    if (!existing) throw new AdminUserNotFoundError(id);

    const user = await this.adminUserRepository.update(id, input);

    await this.auditLogRepository.create({
      actor: actorUsername,
      action: 'ADMIN_USER_UPDATED',
      resourceType: 'AdminUser',
      resourceId: id,
      previousValue: { username: existing.username, role: existing.role, isActive: existing.isActive },
      newValue: { username: user.username, role: user.role, isActive: user.isActive },
    });

    this.logger.info('Admin user updated', { userId: id });
    return user;
  }

  async deleteUser(id: AdminUserId, actorUsername: string): Promise<void> {
    const existing = await this.adminUserRepository.findById(id);
    if (!existing) throw new AdminUserNotFoundError(id);

    await this.adminUserRepository.delete(id);

    await this.auditLogRepository.create({
      actor: actorUsername,
      action: 'ADMIN_USER_DELETED',
      resourceType: 'AdminUser',
      resourceId: id,
      previousValue: { username: existing.username, role: existing.role },
    });

    this.logger.info('Admin user deleted', { userId: id, username: existing.username });
  }

  async changePassword(
    id: AdminUserId,
    newPassword: string,
    actorUsername: string,
  ): Promise<void> {
    if (newPassword.length < 12) {
      throw new ValidationError('Password must be at least 12 characters', [
        { field: 'newPassword', message: 'Password must be at least 12 characters' },
      ]);
    }

    const user = await this.adminUserRepository.findById(id);
    if (!user) throw new AdminUserNotFoundError(id);

    const passwordHash = await this.passwordHashService.hash(newPassword);
    await this.adminUserRepository.updatePassword(id, passwordHash);

    // Invalidate all sessions for this user
    await this.adminSessionRepository.deleteByUserId(id);

    await this.auditLogRepository.create({
      actor: actorUsername,
      action: 'ADMIN_PASSWORD_CHANGED',
      resourceType: 'AdminUser',
      resourceId: id,
    });

    this.logger.info('Admin user password changed and sessions invalidated', { userId: id });
  }

  // --- Authentication ---

  async login(
    username: string,
    password: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<LoginResult> {
    const user = await this.adminUserRepository.findByUsername(username);
    if (!user || !user.isActive) {
      throw new InvalidCredentialsError();
    }

    const isValid = await this.passwordHashService.verify(password, user.passwordHash);
    if (!isValid) {
      throw new InvalidCredentialsError();
    }

    // Generate session token
    const token = randomBytes(32).toString('hex');
    const tokenHash = this.apiKeyHashService.hashApiKey(token);
    const expiresAt = new Date(Date.now() + this.sessionConfig.ttlHours * 3_600_000);

    await this.adminSessionRepository.create({
      adminUserId: user.id,
      tokenHash,
      expiresAt,
      ipAddress: ipAddress ?? null,
      userAgent: userAgent ?? null,
    });

    // Update last login
    await this.adminUserRepository.updateLastLogin(user.id);

    await this.auditLogRepository.create({
      actor: username,
      action: 'ADMIN_LOGIN',
      resourceType: 'AdminUser',
      resourceId: user.id,
      newValue: { ipAddress },
    });

    this.logger.info('Admin user logged in', { userId: user.id, username });
    return { token, user };
  }

  async validateSession(token: string): Promise<ValidateSessionResult> {
    const tokenHash = this.apiKeyHashService.hashApiKey(token);
    const session = await this.adminSessionRepository.findByTokenHash(tokenHash);

    if (!session) {
      throw new InvalidCredentialsError();
    }

    if (session.expiresAt < new Date()) {
      await this.adminSessionRepository.delete(session.id);
      throw new SessionExpiredError();
    }

    const user = await this.adminUserRepository.findById(session.adminUserId);
    if (!user || !user.isActive) {
      throw new InvalidCredentialsError();
    }

    // Touch lastAccessedAt (fire and forget)
    this.adminSessionRepository.updateLastAccessed(session.id).catch(() => {});

    return { user };
  }

  async logout(token: string): Promise<void> {
    const tokenHash = this.apiKeyHashService.hashApiKey(token);
    const session = await this.adminSessionRepository.findByTokenHash(tokenHash);
    if (session) {
      await this.adminSessionRepository.delete(session.id);
      this.logger.info('Admin user logged out', { userId: session.adminUserId });
    }
  }

  // --- Maintenance ---

  async purgeExpiredSessions(): Promise<number> {
    const count = await this.adminSessionRepository.deleteExpired();
    if (count > 0) {
      this.logger.info('Purged expired admin sessions', { count });
    }
    return count;
  }

  async ensureDefaultAdminExists(username: string, password: string): Promise<void> {
    const userCount = await this.adminUserRepository.count();
    if (userCount > 0) {
      this.logger.debug('Admin users already exist, skipping seed');
      return;
    }

    await this.createUser(
      { username, role: AdminRole.SUPER_ADMIN },
      password,
      'system',
    );

    this.logger.warn('Default admin user created — change the password immediately', { username });
  }
}
