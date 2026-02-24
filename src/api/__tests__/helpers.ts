import { vi } from 'vitest';
import { createServer, type ServerDependencies } from '../server.js';
import type { FastifyInstance } from 'fastify';
import type { Logger } from '../../shared/logger/index.js';
import type { AppConfig } from '../../config/app-config.js';
import type { ImapAccountRepository, ChildEmailRepository, IngestedEmailRepository, RoutingRuleRepository, DispatchLogRepository, AuditLogRepository, ExternalEntityRepository, CategoryRepository } from '../../domain/repositories/index.js';
import type { ApiKeyHashService, EncryptionService, ImapClientFactory, MetricsCollector } from '../../application/ports/index.js';
import { NoopMetricsCollector } from '../../infrastructure/metrics/index.js';
import type { CategoryService, ExternalEntityService, ScopedEmailAccessService, EmailIngestionService, ImapConnectionManager, EmailRetentionService, AdminUserService } from '../../application/services/index.js';
import { InvalidCredentialsError } from '../../shared/errors/index.js';
import { AdminRole } from '../../domain/value-objects/index.js';
import { createAdminUserId } from '../../shared/types/index.js';
import type { AdminUser } from '../../domain/entities/index.js';

export const ADMIN_API_KEY = 'raven_test_admin_key_for_testing';
export const ADMIN_AUTH_HEADER = `Bearer ${ADMIN_API_KEY}`;
export const ENTITY_API_KEY = 'raven_test_entity_key_for_testing';
export const ENTITY_AUTH_HEADER = `Bearer ${ENTITY_API_KEY}`;
export const TEST_SESSION_TOKEN = 'test_session_token_for_testing';

export const TEST_ADMIN_USER: AdminUser = {
  id: createAdminUserId('019370a0-0000-7000-8000-000000000001'),
  username: 'testadmin',
  passwordHash: 'hashed_password',
  role: AdminRole.SUPER_ADMIN,
  isActive: true,
  lastLoginAt: null,
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

export function createSessionCookie(token = TEST_SESSION_TOKEN, cookieName = 'raven_session'): string {
  return `${cookieName}=${token}`;
}

export function createMockLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    child: vi.fn().mockReturnThis(),
  };
}

export function createMockConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    nodeEnv: 'test',
    port: 3000,
    logLevel: 'error',
    database: { url: 'postgresql://test:test@localhost:5432/test', maxConnections: 20, idleTimeoutSeconds: 30, connectTimeoutSeconds: 10 },
    encryption: { key: 'a'.repeat(64) },
    apiKeySalt: 'test-salt',
    adminApiKeys: [ADMIN_API_KEY],
    session: { ttlHours: 24, cookieName: 'raven_session', cookieSecure: false, purgeIntervalMs: 3_600_000 },
    adminSeed: { username: 'admin', password: '' },
    alerting: { enabled: false, webhookUrls: [], checkIntervalMs: 60_000, thresholds: { consecutiveImapFailures: 5, deadLetterRatePerMinute: 10, ingestionZeroMinutes: 10 } },
    ingestion: { batchSize: 100 },
    security: { enforceTls: false },
    retention: { globalTtlDays: 90, purgeIntervalMs: 3_600_000 },
    ...overrides,
  };
}

function createMockApiKeyHashService(): ApiKeyHashService {
  const hashes = new Map<string, string>();
  return {
    generateApiKey: vi.fn().mockReturnValue('raven_generated_key'),
    hashApiKey: vi.fn().mockImplementation((key: string) => {
      const hash = `hashed_${key}`;
      hashes.set(key, hash);
      return hash;
    }),
    verifyApiKey: vi.fn().mockImplementation((key: string, hash: string) => {
      return hash === `hashed_${key}`;
    }),
  };
}

function createMockImapAccountRepository(): ImapAccountRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findAllActive: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
    update: vi.fn().mockResolvedValue({}),
    updateHealth: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}

function createMockChildEmailRepository(): ChildEmailRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findByAddress: vi.fn().mockResolvedValue(null),
    findByImapAccount: vi.fn().mockResolvedValue([]),
    findOrCreateByAddress: vi.fn().mockResolvedValue({}),
    create: vi.fn().mockResolvedValue({}),
    update: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}

function createMockIngestedEmailRepository(): IngestedEmailRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findByMessageId: vi.fn().mockResolvedValue(null),
    search: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
    markDeletedFromImap: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    countByChildEmail: vi.fn().mockResolvedValue(0),
    deleteExpiredEmails: vi.fn().mockResolvedValue(0),
  };
}

function createMockCategoryRepository(): CategoryRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findByChildEmail: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
    update: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue(undefined),
    addChildEmails: vi.fn().mockResolvedValue(undefined),
    removeChildEmails: vi.fn().mockResolvedValue(undefined),
    getChildEmailIds: vi.fn().mockResolvedValue([]),
  };
}

function createMockRoutingRuleRepository(): RoutingRuleRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAllActive: vi.fn().mockResolvedValue([]),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
    update: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue(undefined),
  };
}

function createMockDispatchLogRepository(): DispatchLogRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findByEmailId: vi.fn().mockResolvedValue([]),
    findByRuleId: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
    countByStatusSince: vi.fn().mockResolvedValue(0),
  };
}

function createMockExternalEntityRepository(): ExternalEntityRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findByApiKeyHash: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
    update: vi.fn().mockResolvedValue({}),
    delete: vi.fn().mockResolvedValue(undefined),
    setCategoryAccess: vi.fn().mockResolvedValue({}),
    getCategoryAccess: vi.fn().mockResolvedValue([]),
    getReleasedCategoryIds: vi.fn().mockResolvedValue([]),
  };
}

function createMockAuditLogRepository(): AuditLogRepository {
  return {
    create: vi.fn().mockResolvedValue({}),
    findById: vi.fn().mockResolvedValue(null),
    findByResource: vi.fn().mockResolvedValue([]),
    findByActor: vi.fn().mockResolvedValue([]),
  };
}

export function createMockAdminUserService(): AdminUserService {
  return {
    createUser: vi.fn().mockResolvedValue(TEST_ADMIN_USER),
    getUser: vi.fn().mockResolvedValue(TEST_ADMIN_USER),
    listUsers: vi.fn().mockResolvedValue([TEST_ADMIN_USER]),
    updateUser: vi.fn().mockResolvedValue(TEST_ADMIN_USER),
    deleteUser: vi.fn().mockResolvedValue(undefined),
    changePassword: vi.fn().mockResolvedValue(undefined),
    login: vi.fn().mockResolvedValue({ token: TEST_SESSION_TOKEN, user: TEST_ADMIN_USER }),
    validateSession: vi.fn().mockImplementation(async (token: string) => {
      if (token === TEST_SESSION_TOKEN) {
        return { user: TEST_ADMIN_USER };
      }
      throw new InvalidCredentialsError();
    }),
    logout: vi.fn().mockResolvedValue(undefined),
    purgeExpiredSessions: vi.fn().mockResolvedValue(0),
    ensureDefaultAdminExists: vi.fn().mockResolvedValue(undefined),
  } as unknown as AdminUserService;
}

export type TestDeps = ServerDependencies;

export function createTestDeps(overrides: Partial<ServerDependencies> = {}): TestDeps {
  const apiKeyHashService = createMockApiKeyHashService();

  return {
    categoryService: {
      createCategory: vi.fn().mockResolvedValue({}),
      getCategory: vi.fn().mockResolvedValue({}),
      listCategories: vi.fn().mockResolvedValue([]),
      updateCategory: vi.fn().mockResolvedValue({}),
      deleteCategory: vi.fn().mockResolvedValue(undefined),
      addChildEmails: vi.fn().mockResolvedValue(undefined),
      removeChildEmails: vi.fn().mockResolvedValue(undefined),
      addChildEmailsByImapAccount: vi.fn().mockResolvedValue(0),
      addChildEmailsByDomainPattern: vi.fn().mockResolvedValue(0),
      addChildEmailsByAddressPattern: vi.fn().mockResolvedValue(0),
      getChildEmailsInCategory: vi.fn().mockResolvedValue([]),
      getCategoriesForChildEmail: vi.fn().mockResolvedValue([]),
    } as unknown as CategoryService,
    externalEntityService: {
      createEntity: vi.fn().mockResolvedValue({ entity: {}, plaintextApiKey: 'raven_key' }),
      getEntity: vi.fn().mockResolvedValue({}),
      listEntities: vi.fn().mockResolvedValue([]),
      updateEntity: vi.fn().mockResolvedValue({}),
      deleteEntity: vi.fn().mockResolvedValue(undefined),
      setCategoryAccess: vi.fn().mockResolvedValue({}),
      getCategoryAccess: vi.fn().mockResolvedValue([]),
    } as unknown as ExternalEntityService,
    scopedEmailAccessService: {
      getAccessibleChildEmails: vi.fn().mockResolvedValue([]),
      searchEmails: vi.fn().mockResolvedValue({ emails: [], accessibleChildEmailIds: [] }),
      getEmail: vi.fn().mockResolvedValue({}),
    } as unknown as ScopedEmailAccessService,
    emailIngestionService: {
      ingestFromAccount: vi.fn().mockResolvedValue({ ok: true, value: { accountId: 'acc-1', totalFetched: 0, successCount: 0, failureCount: 0, duplicateCount: 0, errors: [] } }),
    } as unknown as EmailIngestionService,
    connectionManager: {
      startPolling: vi.fn().mockResolvedValue(undefined),
      stopPolling: vi.fn(),
      startAll: vi.fn().mockResolvedValue(undefined),
      stopAll: vi.fn(),
      getActivePollerCount: vi.fn().mockReturnValue(2),
      isPolling: vi.fn().mockReturnValue(false),
      calculateBackoffDelay: vi.fn().mockReturnValue(5000),
    } as unknown as ImapConnectionManager,
    adminUserService: createMockAdminUserService(),
    emailRetentionService: {
      purgeExpiredEmails: vi.fn().mockResolvedValue({ totalDeleted: 0, accountResults: [] }),
    } as unknown as EmailRetentionService,
    imapAccountRepository: createMockImapAccountRepository(),
    childEmailRepository: createMockChildEmailRepository(),
    ingestedEmailRepository: createMockIngestedEmailRepository(),
    routingRuleRepository: createMockRoutingRuleRepository(),
    dispatchLogRepository: createMockDispatchLogRepository(),
    auditLogRepository: createMockAuditLogRepository(),
    externalEntityRepository: createMockExternalEntityRepository(),
    categoryRepository: createMockCategoryRepository(),
    apiKeyHashService,
    encryptionService: {
      encrypt: vi.fn().mockImplementation((s: string) => `encrypted_${s}`),
      decrypt: vi.fn().mockImplementation((s: string) => s.replace('encrypted_', '')),
    } as unknown as EncryptionService,
    imapClientFactory: {
      create: vi.fn().mockReturnValue({
        connect: vi.fn(),
        disconnect: vi.fn(),
        fetchUnseenMessages: vi.fn(),
        fetchAllMessages: vi.fn(),
        deleteMessage: vi.fn(),
        testConnection: vi.fn().mockResolvedValue({ ok: true }),
      }),
    } as unknown as ImapClientFactory,
    metricsCollector: new NoopMetricsCollector() as MetricsCollector,
    databaseHealthCheck: {
      isHealthy: vi.fn().mockResolvedValue(true),
    },
    config: createMockConfig(),
    logger: createMockLogger(),
    ...overrides,
  };
}

export async function createTestServer(overrides: Partial<ServerDependencies> = {}): Promise<{ server: FastifyInstance; deps: TestDeps }> {
  const deps = createTestDeps(overrides);
  const server = await createServer(deps);
  return { server, deps };
}
