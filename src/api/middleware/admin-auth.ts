import type { preHandlerAsyncHookHandler } from 'fastify';
import type { AppConfig } from '../../config/app-config.js';
import type { ApiKeyHashService } from '../../application/ports/index.js';
import type { AdminUserService } from '../../application/services/index.js';
import { AdminRole } from '../../domain/value-objects/index.js';

export function createAdminAuth(
  config: AppConfig,
  apiKeyHashService: ApiKeyHashService,
  adminUserService: AdminUserService,
): preHandlerAsyncHookHandler {
  // Pre-hash all admin keys at creation time for timing-safe comparison
  const adminKeyHashes = config.adminApiKeys.map((key) => apiKeyHashService.hashApiKey(key));

  return async (request, reply) => {
    // Strategy 1: Session cookie (for web UI)
    const sessionCookieName = config.session.cookieName;
    const sessionToken = request.cookies[sessionCookieName];

    if (sessionToken) {
      try {
        const { user } = await adminUserService.validateSession(sessionToken);
        request.authContext = {
          type: 'admin',
          userId: user.id,
          username: user.username,
          role: user.role,
        };
        return;
      } catch {
        // Session invalid/expired — fall through to Bearer token check
      }
    }

    // Strategy 2: Bearer token (for scripts/automation)
    const authHeader = request.headers['authorization'];

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7);
      const isValid = adminKeyHashes.some((hash) => apiKeyHashService.verifyApiKey(token, hash));

      if (isValid) {
        request.authContext = {
          type: 'admin',
          userId: null,
          username: 'api-key',
          role: AdminRole.SUPER_ADMIN,
        };
        return;
      }
    }

    // Both strategies failed
    void reply.status(401).send({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing or invalid authentication',
      },
    });
  };
}
