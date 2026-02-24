import type { FastifyInstance, FastifyError } from 'fastify';
import { RavenError, ValidationError } from '../../shared/errors/index.js';
import type { Logger } from '../../shared/logger/index.js';

const ERROR_STATUS_MAP: Record<string, number> = {
  VALIDATION_ERROR: 400,
  INVALID_CREDENTIALS: 401,
  SESSION_EXPIRED: 401,
  ACCESS_DENIED: 403,
  INSUFFICIENT_PERMISSIONS: 403,
  CHILD_EMAIL_NOT_FOUND: 404,
  CATEGORY_NOT_FOUND: 404,
  EXTERNAL_ENTITY_NOT_FOUND: 404,
  IMAP_ACCOUNT_NOT_FOUND: 404,
  ROUTING_RULE_NOT_FOUND: 404,
  INGESTED_EMAIL_NOT_FOUND: 404,
  ADMIN_USER_NOT_FOUND: 404,
  DUPLICATE_EMAIL: 409,
  IMAP_CONNECTION_ERROR: 502,
  ENCRYPTION_ERROR: 500,
  ROUTING_RULE_ERROR: 500,
  DISPATCH_ERROR: 500,
  CONFIGURATION_ERROR: 500,
};

export function registerErrorHandler(app: FastifyInstance, logger: Logger, isDev: boolean): void {
  app.setErrorHandler((error: FastifyError | Error, request, reply) => {
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- correlationId may not be set if error occurs before request-context hook runs
    const correlationId = request.correlationId ?? 'unknown';

    if (error instanceof RavenError) {
      const statusCode = ERROR_STATUS_MAP[error.code] ?? 500;

      if (statusCode >= 500) {
        logger.error('Server error', { code: error.code, message: error.message, correlationId });
      } else {
        logger.warn('Client error', { code: error.code, message: error.message, correlationId });
      }

      const responseBody: Record<string, unknown> = {
        error: {
          code: error.code,
          message: statusCode >= 500 && !isDev ? 'Internal server error' : error.message,
        },
      };

      if (error instanceof ValidationError && error.details.length > 0) {
        (responseBody['error'] as Record<string, unknown>)['details'] = error.details;
      }

      return reply.status(statusCode).send(responseBody);
    }

    // Fastify validation errors (from content-type parsing, etc.)
    const fastifyError = error as FastifyError;
    if (fastifyError.statusCode && fastifyError.statusCode < 500) {
      logger.warn('Fastify client error', {
        message: fastifyError.message,
        statusCode: fastifyError.statusCode,
        correlationId,
      });
      return reply.status(fastifyError.statusCode).send({
        error: {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- code may not be present on all FastifyError instances
          code: fastifyError.code ?? 'BAD_REQUEST',
          message: fastifyError.message,
        },
      });
    }

    logger.error('Unhandled error', {
      message: error.message,
      stack: error.stack,
      correlationId,
    });

    return reply.status(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: isDev ? error.message : 'Internal server error',
      },
    });
  });
}
