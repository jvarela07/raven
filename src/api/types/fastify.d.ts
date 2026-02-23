import 'fastify';
import type { ExternalEntity } from '../../domain/entities/index.js';

declare module 'fastify' {
  interface FastifyRequest {
    correlationId: string;
    authContext?:
      | { type: 'admin' }
      | { type: 'entity'; entity: ExternalEntity };
  }
}
