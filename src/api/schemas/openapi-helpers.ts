import type { ZodType as Zod4Type } from 'zod';
import { ZodType as Zod3Type } from 'zod/v3';
import { zodToJsonSchema } from 'zod-to-json-schema';

export function toJsonSchema(schema: Zod3Type | Zod4Type): Record<string, unknown> {
  if (schema instanceof Zod3Type) {
    return zodToJsonSchema(schema, { target: 'openApi3' });
  }

  // The legacy converter does not support Zod 4. Preserve the existing
  // empty Fastify schema; request validation is handled by validate().
  return {};
}
