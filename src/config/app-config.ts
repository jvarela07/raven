import { z } from 'zod';
import { ConfigurationError } from '../shared/errors/index.js';

const appConfigSchema = z.object({
  nodeEnv: z.enum(['development', 'production', 'test']).default('development'),
  port: z.coerce.number().int().min(1).max(65535).default(3000),
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  database: z.object({
    url: z.string().min(1),
    maxConnections: z.coerce.number().int().min(1).max(100).default(20),
    idleTimeoutSeconds: z.coerce.number().int().min(0).default(30),
    connectTimeoutSeconds: z.coerce.number().int().min(1).max(60).default(10),
  }),
  encryption: z.object({
    key: z.string().min(64, 'Encryption key must be at least 64 hex characters (256 bits)'),
  }),
  apiKeySalt: z.string().min(1),
  adminApiKeys: z
    .string()
    .default('')
    .transform((s) => s ? s.split(',').map((k) => k.trim()).filter(Boolean) : []),
  session: z.object({
    ttlHours: z.coerce.number().int().min(1).max(720).default(24),
    cookieName: z.string().default('raven_session'),
    cookieSecure: z.coerce.boolean().default(true),
    purgeIntervalMs: z.coerce.number().int().min(60_000).default(3_600_000),
  }).default({
    ttlHours: 24,
    cookieName: 'raven_session',
    cookieSecure: true,
    purgeIntervalMs: 3_600_000,
  }),
  adminSeed: z.object({
    username: z.string().default('admin'),
    password: z.string().default(''),
  }).default({
    username: 'admin',
    password: '',
  }),
  alerting: z.object({
    enabled: z.coerce.boolean().default(false),
    webhookUrls: z.string().default('').transform((s) => s ? s.split(',').map((u) => u.trim()).filter(Boolean) : []),
    checkIntervalMs: z.coerce.number().int().min(30_000).default(60_000),
    thresholds: z.object({
      consecutiveImapFailures: z.coerce.number().int().min(1).default(5),
      deadLetterRatePerMinute: z.coerce.number().min(0).default(10),
      ingestionZeroMinutes: z.coerce.number().int().min(1).default(10),
    }).default({ consecutiveImapFailures: 5, deadLetterRatePerMinute: 10, ingestionZeroMinutes: 10 }),
  }).default({
    enabled: false,
    webhookUrls: [] as string[],
    checkIntervalMs: 60_000,
    thresholds: { consecutiveImapFailures: 5, deadLetterRatePerMinute: 10, ingestionZeroMinutes: 10 },
  }),
  ingestion: z.object({
    batchSize: z.coerce.number().int().min(1).max(1000).default(100),
  }).default({ batchSize: 100 }),
  security: z.object({
    enforceTls: z.coerce.boolean().default(true),
  }).default({ enforceTls: true }),
  retention: z.object({
    globalTtlDays: z.coerce.number().int().min(1).default(90),
    purgeIntervalMs: z.coerce.number().int().min(60_000).default(3_600_000),
  }).default({ globalTtlDays: 90, purgeIntervalMs: 3_600_000 }),
});

export type AppConfig = z.infer<typeof appConfigSchema>;

export function loadConfig(): AppConfig {
  const result = appConfigSchema.safeParse({
    nodeEnv: process.env['NODE_ENV'],
    port: process.env['PORT'],
    logLevel: process.env['LOG_LEVEL'],
    database: {
      url: process.env['DATABASE_URL'],
      maxConnections: process.env['DATABASE_MAX_CONNECTIONS'],
      idleTimeoutSeconds: process.env['DATABASE_IDLE_TIMEOUT'],
      connectTimeoutSeconds: process.env['DATABASE_CONNECT_TIMEOUT'],
    },
    encryption: {
      key: process.env['ENCRYPTION_KEY'],
    },
    apiKeySalt: process.env['API_KEY_SALT'],
    adminApiKeys: process.env['ADMIN_API_KEYS'],
    session: {
      ttlHours: process.env['SESSION_TTL_HOURS'],
      cookieName: process.env['SESSION_COOKIE_NAME'],
      cookieSecure: process.env['SESSION_COOKIE_SECURE'],
      purgeIntervalMs: process.env['SESSION_PURGE_INTERVAL_MS'],
    },
    adminSeed: {
      username: process.env['ADMIN_SEED_USERNAME'],
      password: process.env['ADMIN_SEED_PASSWORD'],
    },
    alerting: {
      enabled: process.env['ALERTING_ENABLED'],
      webhookUrls: process.env['ALERTING_WEBHOOK_URLS'],
      checkIntervalMs: process.env['ALERTING_CHECK_INTERVAL_MS'],
      thresholds: {
        consecutiveImapFailures: process.env['ALERTING_CONSECUTIVE_IMAP_FAILURES'],
        deadLetterRatePerMinute: process.env['ALERTING_DEAD_LETTER_RATE_PER_MINUTE'],
        ingestionZeroMinutes: process.env['ALERTING_INGESTION_ZERO_MINUTES'],
      },
    },
    ingestion: {
      batchSize: process.env['INGESTION_BATCH_SIZE'],
    },
    security: {
      enforceTls: process.env['SECURITY_ENFORCE_TLS'],
    },
    retention: {
      globalTtlDays: process.env['RETENTION_GLOBAL_TTL_DAYS'],
      purgeIntervalMs: process.env['RETENTION_PURGE_INTERVAL_MS'],
    },
  });

  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new ConfigurationError(`Invalid configuration:\n${issues}`);
  }

  return result.data;
}
