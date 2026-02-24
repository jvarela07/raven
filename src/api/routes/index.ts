import type { FastifyInstance } from 'fastify';
import type { ServerDependencies } from '../server.js';
import { createAdminAuth } from '../middleware/admin-auth.js';
import { createEntityAuth } from '../middleware/entity-auth.js';
import { healthRoutes } from './health.js';
import { imapAccountRoutes } from './imap-accounts.js';
import { emailRoutes } from './emails.js';
import { childEmailRoutes } from './child-emails.js';
import { categoryRoutes } from './categories.js';
import { routingRuleRoutes } from './routing-rules.js';
import { externalEntityRoutes } from './external-entities.js';
import { externalScopedRoutes } from './external-scoped.js';
import { metricsRoutes } from './metrics.js';
import { retentionRoutes } from './retention.js';
import { authRoutes } from './auth.js';
import { adminUserRoutes } from './admin-users.js';

export async function registerRoutes(app: FastifyInstance, deps: ServerDependencies): Promise<void> {
  const adminAuth = createAdminAuth(deps.config, deps.apiKeyHashService, deps.adminUserService);
  const entityAuth = createEntityAuth(deps.externalEntityRepository, deps.apiKeyHashService);

  // Health check & metrics — no auth
  await app.register(healthRoutes, { deps, adminAuth });
  await app.register(metricsRoutes, { deps });

  // Auth routes — no admin auth (login/logout/me)
  await app.register(authRoutes, { prefix: '/api/auth', deps });

  // Admin routes — all require admin auth
  await app.register(
    async (adminApp) => {
      adminApp.addHook('preHandler', adminAuth);

      await adminApp.register(imapAccountRoutes, { prefix: '/imap-accounts', deps });
      await adminApp.register(emailRoutes, { prefix: '/emails', deps });
      await adminApp.register(childEmailRoutes, { prefix: '/child-emails', deps });
      await adminApp.register(categoryRoutes, { prefix: '/categories', deps });
      await adminApp.register(routingRuleRoutes, { prefix: '/routing-rules', deps });
      await adminApp.register(externalEntityRoutes, { prefix: '/external-entities', deps });
      await adminApp.register(retentionRoutes, { prefix: '/retention', deps });
      await adminApp.register(adminUserRoutes, { prefix: '/admin-users', deps });
    },
    { prefix: '/api' },
  );

  // External entity scoped routes — entity auth
  await app.register(
    async (externalApp) => {
      externalApp.addHook('preHandler', entityAuth);
      await externalApp.register(externalScopedRoutes, { deps });
    },
    { prefix: '/api/external' },
  );
}
