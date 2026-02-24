import { vi, describe, it, expect, beforeEach } from 'vitest';
import { AdminUserService } from '../admin-user-service.js';
import type { SessionConfig } from '../admin-user-service.js';
import type {
  AdminUserRepository,
  AdminSessionRepository,
  AuditLogRepository,
} from '../../../domain/repositories/index.js';
import type { PasswordHashService, ApiKeyHashService } from '../../ports/index.js';
import type { Logger } from '../../../shared/logger/index.js';
import { AdminRole } from '../../../domain/value-objects/index.js';
import {
  createAdminUserId,
  createAdminSessionId,
} from '../../../shared/types/index.js';
import {
  InvalidCredentialsError,
  SessionExpiredError,
  ValidationError,
} from '../../../shared/errors/index.js';

// ── helpers ──────────────────────────────────────────────────────────

function createMockLogger(): Logger {
  const logger: Logger = {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
  return logger;
}

const mockUser = {
  id: createAdminUserId('user-1'),
  username: 'admin',
  passwordHash: 'bcrypt_hash',
  role: AdminRole.SUPER_ADMIN,
  isActive: true,
  lastLoginAt: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockSession = {
  id: createAdminSessionId('session-1'),
  adminUserId: createAdminUserId('user-1'),
  tokenHash: 'hashed_token',
  expiresAt: new Date(Date.now() + 86400000),
  createdAt: new Date(),
  lastAccessedAt: new Date(),
  ipAddress: null,
  userAgent: null,
};

// ── suite ────────────────────────────────────────────────────────────

describe('AdminUserService', () => {
  let service: AdminUserService;
  let mockAdminUserRepo: AdminUserRepository;
  let mockAdminSessionRepo: AdminSessionRepository;
  let mockAuditLogRepo: AuditLogRepository;
  let mockPasswordHashService: PasswordHashService;
  let mockApiKeyHashService: ApiKeyHashService;
  let sessionConfig: SessionConfig;
  let logger: Logger;

  beforeEach(() => {
    mockAdminUserRepo = {
      findById: vi.fn(),
      findByUsername: vi.fn(),
      findAll: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      updatePassword: vi.fn(),
      updateLastLogin: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    };

    mockAdminSessionRepo = {
      findByTokenHash: vi.fn(),
      create: vi.fn(),
      updateLastAccessed: vi.fn(),
      delete: vi.fn(),
      deleteByUserId: vi.fn(),
      deleteExpired: vi.fn(),
    };

    mockAuditLogRepo = {
      create: vi.fn(),
      findById: vi.fn(),
      findByResource: vi.fn(),
      findByActor: vi.fn(),
    };

    mockPasswordHashService = {
      hash: vi.fn(),
      verify: vi.fn(),
    };

    mockApiKeyHashService = {
      generateApiKey: vi.fn(),
      hashApiKey: vi.fn(),
      verifyApiKey: vi.fn(),
    };

    sessionConfig = {
      ttlHours: 24,
      cookieName: 'raven_session',
      cookieSecure: false,
    };

    logger = createMockLogger();

    service = new AdminUserService(
      mockAdminUserRepo,
      mockAdminSessionRepo,
      mockAuditLogRepo,
      mockPasswordHashService,
      mockApiKeyHashService,
      sessionConfig,
      logger,
    );
  });

  // ── createUser ───────────────────────────────────────────────────

  describe('createUser', () => {
    it('should create a user with hashed password', async () => {
      vi.mocked(mockPasswordHashService.hash).mockResolvedValue('hashed_pw');
      vi.mocked(mockAdminUserRepo.create).mockResolvedValue(mockUser);
      vi.mocked(mockAuditLogRepo.create).mockResolvedValue({} as any);

      const result = await service.createUser(
        { username: 'admin', role: AdminRole.SUPER_ADMIN },
        'securePassword1',
        'system',
      );

      expect(mockPasswordHashService.hash).toHaveBeenCalledWith('securePassword1');
      expect(mockAdminUserRepo.create).toHaveBeenCalledWith({
        username: 'admin',
        role: AdminRole.SUPER_ADMIN,
        passwordHash: 'hashed_pw',
      });
      expect(mockAuditLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: 'system',
          action: 'ADMIN_USER_CREATED',
          resourceType: 'AdminUser',
        }),
      );
      expect(result).toEqual(mockUser);
    });

    it('should reject password shorter than 12 characters', async () => {
      await expect(
        service.createUser(
          { username: 'admin', role: AdminRole.SUPER_ADMIN },
          'short',
          'system',
        ),
      ).rejects.toThrow(ValidationError);

      expect(mockPasswordHashService.hash).not.toHaveBeenCalled();
      expect(mockAdminUserRepo.create).not.toHaveBeenCalled();
    });

    it('should accept a password that is exactly 12 characters', async () => {
      vi.mocked(mockPasswordHashService.hash).mockResolvedValue('hashed_pw');
      vi.mocked(mockAdminUserRepo.create).mockResolvedValue(mockUser);
      vi.mocked(mockAuditLogRepo.create).mockResolvedValue({} as any);

      await expect(
        service.createUser(
          { username: 'admin', role: AdminRole.SUPER_ADMIN },
          'exactly12chr',
          'system',
        ),
      ).resolves.toBeDefined();

      expect(mockPasswordHashService.hash).toHaveBeenCalledWith('exactly12chr');
    });
  });

  // ── login ────────────────────────────────────────────────────────

  describe('login', () => {
    it('should return a token and user on successful login', async () => {
      vi.mocked(mockAdminUserRepo.findByUsername).mockResolvedValue(mockUser);
      vi.mocked(mockPasswordHashService.verify).mockResolvedValue(true);
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.create).mockResolvedValue(mockSession);
      vi.mocked(mockAdminUserRepo.updateLastLogin).mockResolvedValue(undefined);
      vi.mocked(mockAuditLogRepo.create).mockResolvedValue({} as any);

      const result = await service.login('admin', 'securePassword1', '127.0.0.1', 'TestAgent');

      expect(mockAdminUserRepo.findByUsername).toHaveBeenCalledWith('admin');
      expect(mockPasswordHashService.verify).toHaveBeenCalledWith('securePassword1', 'bcrypt_hash');
      expect(mockApiKeyHashService.hashApiKey).toHaveBeenCalled();
      expect(mockAdminSessionRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          adminUserId: mockUser.id,
          tokenHash: 'hashed_token',
          ipAddress: '127.0.0.1',
          userAgent: 'TestAgent',
        }),
      );
      expect(mockAdminUserRepo.updateLastLogin).toHaveBeenCalledWith(mockUser.id);
      expect(result.user).toEqual(mockUser);
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe('string');
    });

    it('should throw InvalidCredentialsError when password is wrong', async () => {
      vi.mocked(mockAdminUserRepo.findByUsername).mockResolvedValue(mockUser);
      vi.mocked(mockPasswordHashService.verify).mockResolvedValue(false);

      await expect(
        service.login('admin', 'wrongPassword1'),
      ).rejects.toThrow(InvalidCredentialsError);

      expect(mockAdminSessionRepo.create).not.toHaveBeenCalled();
    });

    it('should throw InvalidCredentialsError when user is not found', async () => {
      vi.mocked(mockAdminUserRepo.findByUsername).mockResolvedValue(null);

      await expect(
        service.login('nonexistent', 'password12345'),
      ).rejects.toThrow(InvalidCredentialsError);

      expect(mockPasswordHashService.verify).not.toHaveBeenCalled();
    });

    it('should throw InvalidCredentialsError when user is inactive', async () => {
      const inactiveUser = { ...mockUser, isActive: false };
      vi.mocked(mockAdminUserRepo.findByUsername).mockResolvedValue(inactiveUser);

      await expect(
        service.login('admin', 'securePassword1'),
      ).rejects.toThrow(InvalidCredentialsError);

      expect(mockPasswordHashService.verify).not.toHaveBeenCalled();
    });

    it('should create audit log entry on successful login', async () => {
      vi.mocked(mockAdminUserRepo.findByUsername).mockResolvedValue(mockUser);
      vi.mocked(mockPasswordHashService.verify).mockResolvedValue(true);
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.create).mockResolvedValue(mockSession);
      vi.mocked(mockAdminUserRepo.updateLastLogin).mockResolvedValue(undefined);
      vi.mocked(mockAuditLogRepo.create).mockResolvedValue({} as any);

      await service.login('admin', 'securePassword1', '10.0.0.1');

      expect(mockAuditLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: 'admin',
          action: 'ADMIN_LOGIN',
          resourceType: 'AdminUser',
          resourceId: mockUser.id,
          newValue: { ipAddress: '10.0.0.1' },
        }),
      );
    });
  });

  // ── validateSession ──────────────────────────────────────────────

  describe('validateSession', () => {
    it('should return user for a valid session', async () => {
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.findByTokenHash).mockResolvedValue(mockSession);
      vi.mocked(mockAdminUserRepo.findById).mockResolvedValue(mockUser);
      vi.mocked(mockAdminSessionRepo.updateLastAccessed).mockResolvedValue(undefined);

      const result = await service.validateSession('raw_token');

      expect(mockApiKeyHashService.hashApiKey).toHaveBeenCalledWith('raw_token');
      expect(mockAdminSessionRepo.findByTokenHash).toHaveBeenCalledWith('hashed_token');
      expect(mockAdminUserRepo.findById).toHaveBeenCalledWith(mockSession.adminUserId);
      expect(result.user).toEqual(mockUser);
    });

    it('should throw InvalidCredentialsError when session is not found', async () => {
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.findByTokenHash).mockResolvedValue(null);

      await expect(
        service.validateSession('invalid_token'),
      ).rejects.toThrow(InvalidCredentialsError);
    });

    it('should delete session and throw SessionExpiredError when session is expired', async () => {
      const expiredSession = {
        ...mockSession,
        expiresAt: new Date(Date.now() - 1000),
      };
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.findByTokenHash).mockResolvedValue(expiredSession);
      vi.mocked(mockAdminSessionRepo.delete).mockResolvedValue(undefined);

      await expect(
        service.validateSession('expired_token'),
      ).rejects.toThrow(SessionExpiredError);

      expect(mockAdminSessionRepo.delete).toHaveBeenCalledWith(expiredSession.id);
    });

    it('should throw InvalidCredentialsError when user is inactive', async () => {
      const inactiveUser = { ...mockUser, isActive: false };
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.findByTokenHash).mockResolvedValue(mockSession);
      vi.mocked(mockAdminUserRepo.findById).mockResolvedValue(inactiveUser);

      await expect(
        service.validateSession('raw_token'),
      ).rejects.toThrow(InvalidCredentialsError);
    });
  });

  // ── logout ───────────────────────────────────────────────────────

  describe('logout', () => {
    it('should delete session by token hash', async () => {
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.findByTokenHash).mockResolvedValue(mockSession);
      vi.mocked(mockAdminSessionRepo.delete).mockResolvedValue(undefined);

      await service.logout('raw_token');

      expect(mockApiKeyHashService.hashApiKey).toHaveBeenCalledWith('raw_token');
      expect(mockAdminSessionRepo.findByTokenHash).toHaveBeenCalledWith('hashed_token');
      expect(mockAdminSessionRepo.delete).toHaveBeenCalledWith(mockSession.id);
    });

    it('should do nothing when session is not found', async () => {
      vi.mocked(mockApiKeyHashService.hashApiKey).mockReturnValue('hashed_token');
      vi.mocked(mockAdminSessionRepo.findByTokenHash).mockResolvedValue(null);

      await service.logout('unknown_token');

      expect(mockAdminSessionRepo.delete).not.toHaveBeenCalled();
    });
  });

  // ── changePassword ───────────────────────────────────────────────

  describe('changePassword', () => {
    it('should hash new password, update it, and invalidate all sessions', async () => {
      vi.mocked(mockAdminUserRepo.findById).mockResolvedValue(mockUser);
      vi.mocked(mockPasswordHashService.hash).mockResolvedValue('new_hashed_pw');
      vi.mocked(mockAdminUserRepo.updatePassword).mockResolvedValue(undefined);
      vi.mocked(mockAdminSessionRepo.deleteByUserId).mockResolvedValue(undefined);
      vi.mocked(mockAuditLogRepo.create).mockResolvedValue({} as any);

      await service.changePassword(mockUser.id, 'newSecurePass1', 'admin');

      expect(mockPasswordHashService.hash).toHaveBeenCalledWith('newSecurePass1');
      expect(mockAdminUserRepo.updatePassword).toHaveBeenCalledWith(mockUser.id, 'new_hashed_pw');
      expect(mockAdminSessionRepo.deleteByUserId).toHaveBeenCalledWith(mockUser.id);
      expect(mockAuditLogRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: 'admin',
          action: 'ADMIN_PASSWORD_CHANGED',
          resourceType: 'AdminUser',
          resourceId: mockUser.id,
        }),
      );
    });

    it('should reject new password shorter than 12 characters', async () => {
      await expect(
        service.changePassword(mockUser.id, 'short', 'admin'),
      ).rejects.toThrow(ValidationError);

      expect(mockPasswordHashService.hash).not.toHaveBeenCalled();
      expect(mockAdminUserRepo.updatePassword).not.toHaveBeenCalled();
    });
  });

  // ── ensureDefaultAdminExists ─────────────────────────────────────

  describe('ensureDefaultAdminExists', () => {
    it('should create default admin when no users exist', async () => {
      vi.mocked(mockAdminUserRepo.count).mockResolvedValue(0);
      vi.mocked(mockPasswordHashService.hash).mockResolvedValue('hashed_pw');
      vi.mocked(mockAdminUserRepo.create).mockResolvedValue(mockUser);
      vi.mocked(mockAuditLogRepo.create).mockResolvedValue({} as any);

      await service.ensureDefaultAdminExists('admin', 'defaultPass1234');

      expect(mockAdminUserRepo.count).toHaveBeenCalled();
      expect(mockAdminUserRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          username: 'admin',
          role: AdminRole.SUPER_ADMIN,
        }),
      );
    });

    it('should skip creation when users already exist', async () => {
      vi.mocked(mockAdminUserRepo.count).mockResolvedValue(1);

      await service.ensureDefaultAdminExists('admin', 'defaultPass1234');

      expect(mockAdminUserRepo.create).not.toHaveBeenCalled();
      expect(mockPasswordHashService.hash).not.toHaveBeenCalled();
    });
  });

  // ── purgeExpiredSessions ─────────────────────────────────────────

  describe('purgeExpiredSessions', () => {
    it('should call deleteExpired and return count', async () => {
      vi.mocked(mockAdminSessionRepo.deleteExpired).mockResolvedValue(5);

      const count = await service.purgeExpiredSessions();

      expect(mockAdminSessionRepo.deleteExpired).toHaveBeenCalled();
      expect(count).toBe(5);
    });

    it('should not log when no sessions are purged', async () => {
      vi.mocked(mockAdminSessionRepo.deleteExpired).mockResolvedValue(0);

      const count = await service.purgeExpiredSessions();

      expect(count).toBe(0);
      // logger.info should not be called for purge when count is 0
      // (child was called in constructor, but info should not be called for this specific operation)
      const infoCalls = vi.mocked(logger.info).mock.calls;
      const purgeLogCall = infoCalls.find(
        (call) => typeof call[0] === 'string' && call[0].includes('Purged'),
      );
      expect(purgeLogCall).toBeUndefined();
    });
  });
});
