import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyCookie from '@fastify/cookie';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import type { AppConfig } from '../config/app-config.js';
import type { Logger } from '../shared/logger/index.js';
import type {
  CategoryService,
  ExternalEntityService,
  ScopedEmailAccessService,
  EmailIngestionService,
  ImapConnectionManager,
  EmailRetentionService,
  AdminUserService,
} from '../application/services/index.js';
import type {
  ImapAccountRepository,
  ChildEmailRepository,
  IngestedEmailRepository,
  RoutingRuleRepository,
  DispatchLogRepository,
  AuditLogRepository,
  ExternalEntityRepository,
  CategoryRepository,
} from '../domain/repositories/index.js';
import type { ApiKeyHashService, EncryptionService, ImapClientFactory, MetricsCollector, DatabaseHealthCheck } from '../application/ports/index.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { registerRequestContext } from './plugins/request-context.js';
import { registerMetricsHook } from './plugins/metrics-hook.js';
import { registerRoutes } from './routes/index.js';

export interface ServerDependencies {
  // Application services
  categoryService: CategoryService;
  externalEntityService: ExternalEntityService;
  scopedEmailAccessService: ScopedEmailAccessService;
  emailIngestionService: EmailIngestionService;
  connectionManager: ImapConnectionManager;
  adminUserService: AdminUserService;

  // Retention
  emailRetentionService: EmailRetentionService;

  // Repositories
  imapAccountRepository: ImapAccountRepository;
  childEmailRepository: ChildEmailRepository;
  ingestedEmailRepository: IngestedEmailRepository;
  routingRuleRepository: RoutingRuleRepository;
  dispatchLogRepository: DispatchLogRepository;
  auditLogRepository: AuditLogRepository;
  externalEntityRepository: ExternalEntityRepository;
  categoryRepository: CategoryRepository;

  // Infrastructure
  apiKeyHashService: ApiKeyHashService;
  encryptionService: EncryptionService;
  imapClientFactory: ImapClientFactory;
  metricsCollector: MetricsCollector;
  databaseHealthCheck: DatabaseHealthCheck;

  // Config & logging
  config: AppConfig;
  logger: Logger;
}

export async function createServer(deps: ServerDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
    requestIdHeader: 'x-request-id',
    genReqId: () => crypto.randomUUID(),
    bodyLimit: 1_048_576, // 1MB
  });

  // --- Plugins ---
  await app.register(cors, {
    origin: deps.config.nodeEnv === 'production' ? false : true,
    credentials: true,
  });

  await app.register(fastifyCookie, {
    secret: deps.config.encryption.key.slice(0, 32),
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
    keyGenerator: (request) => request.ip,
    errorResponseBuilder: () => ({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later',
      },
    }),
  });

  // --- API Documentation ---
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Raven API',
        description: 'Email ingestion, routing, and dispatch platform',
        version: '1.0.0',
      },
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
          },
        },
      },
    },
  });

  if (deps.config.nodeEnv !== 'production') {
    await app.register(swaggerUi, {
      routePrefix: '/docs',
    });
  }

  // --- Global hooks & error handler ---
  registerRequestContext(app, deps.logger);
  registerMetricsHook(app, deps.metricsCollector);
  registerErrorHandler(app, deps.logger, deps.config.nodeEnv !== 'production');

  // --- Routes ---
  await registerRoutes(app, deps);

  return app;
}
