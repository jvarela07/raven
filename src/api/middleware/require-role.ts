import type { preHandlerHookHandler } from 'fastify';
import type { AdminRole } from '../../domain/value-objects/index.js';
import { hasMinimumRole } from '../../domain/value-objects/index.js';

export function requireRole(minimumRole: AdminRole): preHandlerHookHandler {
  return (request, reply, done) => {
    const auth = request.authContext;

    if (!auth || auth.type !== 'admin') {
      void reply.status(401).send({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      });
      return;
    }

    if (!hasMinimumRole(auth.role, minimumRole)) {
      void reply.status(403).send({
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'You do not have permission to perform this action',
        },
      });
      return;
    }

    done();
  };
}
