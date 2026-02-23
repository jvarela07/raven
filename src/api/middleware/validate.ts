import type { preHandlerHookHandler } from 'fastify';
import type { z } from 'zod';

interface ValidationSchemas {
  body?: z.ZodType;
  params?: z.ZodType;
  querystring?: z.ZodType;
}

export function validate(schemas: ValidationSchemas): preHandlerHookHandler {
  return (request, reply, done) => {
    const errors: Array<{ field: string; message: string }> = [];

    if (schemas.body) {
      const result = schemas.body.safeParse(request.body);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.join('.') || 'body',
            message: issue.message,
          });
        }
      } else {
        request.body = result.data;
      }
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(request.params);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.join('.') || 'params',
            message: issue.message,
          });
        }
      } else {
        request.params = result.data as Record<string, unknown>;
      }
    }

    if (schemas.querystring) {
      const result = schemas.querystring.safeParse(request.query);
      if (!result.success) {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.join('.') || 'query',
            message: issue.message,
          });
        }
      } else {
        request.query = result.data as Record<string, unknown>;
      }
    }

    if (errors.length > 0) {
      void reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: errors,
        },
      });
      return;
    }

    done();
  };
}
