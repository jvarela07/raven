import 'fastify';
import type { ExternalEntity } from '../../domain/entities/index.js';
import type { AdminUserId } from '../../shared/types/index.js';
import type { AdminRole } from '../../domain/value-objects/index.js';

declare module 'fastify' {
  interface FastifyRequest {
    correlationId: string;
    authContext?:
      | {
          type: 'admin';
          userId: AdminUserId | null;
          username: string;
          role: AdminRole;
        }
      | { type: 'entity'; entity: ExternalEntity };
  }
}
