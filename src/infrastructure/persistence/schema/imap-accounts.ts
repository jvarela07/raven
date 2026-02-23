import { pgTable, uuid, varchar, integer, boolean, timestamp, pgEnum } from 'drizzle-orm/pg-core';

export const pollingStrategyEnum = pgEnum('polling_strategy', ['INTERVAL', 'IDLE']);
export const fetchStrategyEnum = pgEnum('fetch_strategy', ['UNSEEN', 'ALL']);
export const connectionStateEnum = pgEnum('connection_state', ['CONNECTED', 'DISCONNECTED', 'ERROR']);

export const imapAccounts = pgTable('imap_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  host: varchar('host', { length: 255 }).notNull(),
  port: integer('port').notNull(),
  tls: boolean('tls').notNull().default(true),
  username: varchar('username', { length: 255 }).notNull(),
  encryptedPassword: varchar('encrypted_password', { length: 1024 }).notNull(),
  pollingStrategy: pollingStrategyEnum('polling_strategy').notNull().default('INTERVAL'),
  pollingIntervalMs: integer('polling_interval_ms').notNull().default(60000),
  fetchStrategy: fetchStrategyEnum('fetch_strategy').notNull().default('UNSEEN'),
  connectionState: connectionStateEnum('connection_state').notNull().default('DISCONNECTED'),
  lastSuccessfulPoll: timestamp('last_successful_poll', { withTimezone: true }),
  consecutiveErrors: integer('consecutive_errors').notNull().default(0),
  lastError: varchar('last_error', { length: 2048 }),
  retentionTtlDays: integer('retention_ttl_days'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
