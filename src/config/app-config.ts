import { z } from 'zod';
import { ConfigurationError } from '../shared/errors/index.js';

const appConfigSchema = z.object({
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  port: z.coerce.number().int().min(1).max(65535).default(3000),
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  database: z.object({
    url: z.string().min(1),
  }),
  encryption: z.object({
    key: z.string().min(64, 'Encryption key must be at least 64 hex characters (256 bits)'),
  }),
  apiKeySalt: z.string().min(1),
});

export type AppConfig = z.infer<typeof appConfigSchema>;

export function loadConfig(): AppConfig {
  const result = appConfigSchema.safeParse({
    nodeEnv: process.env['NODE_ENV'],
    port: process.env['PORT'],
    logLevel: process.env['LOG_LEVEL'],
    database: {
      url: process.env['DATABASE_URL'],
    },
    encryption: {
      key: process.env['ENCRYPTION_KEY'],
    },
    apiKeySalt: process.env['API_KEY_SALT'],
  });

  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new ConfigurationError(`Invalid configuration:\n${issues}`);
  }

  return result.data;
}
