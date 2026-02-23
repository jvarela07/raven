import type { preHandlerHookHandler } from 'fastify';
import type { AppConfig } from '../../config/app-config.js';
import type { ApiKeyHashService } from '../../application/ports/index.js';

export function createAdminAuth(
  config: AppConfig,
  apiKeyHashService: ApiKeyHashService,
): preHandlerHookHandler {
  // Pre-hash all admin keys at creation time for timing-safe comparison
  const adminKeyHashes = config.adminApiKeys.map((key) => apiKeyHashService.hashApiKey(key));

  return (request, reply, done) => {
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      void reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Missing or invalid Authorization header',
        },
      });
      return;
    }

    const token = authHeader.slice(7);

    const isValid = adminKeyHashes.some((hash) => apiKeyHashService.verifyApiKey(token, hash));

    if (!isValid) {
      void reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid API key',
        },
      });
      return;
    }

    request.authContext = { type: 'admin' };
    done();
  };
}
