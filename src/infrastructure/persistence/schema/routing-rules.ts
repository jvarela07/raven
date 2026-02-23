import { pgTable, uuid, varchar, text, jsonb, boolean, integer, timestamp, index } from 'drizzle-orm/pg-core';
import { imapAccounts } from './imap-accounts.js';
import { categories } from './categories.js';
import type { MatchCriteria } from '../../../domain/value-objects/index.js';
import type { TargetEndpoint } from '../../../domain/entities/index.js';

export const routingRules = pgTable(
  'routing_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 255 }).notNull(),
    matchCriteria: jsonb('match_criteria').notNull().$type<MatchCriteria>(),
    payloadTemplate: text('payload_template').notNull(),
    targetEndpoint: jsonb('target_endpoint').notNull().$type<TargetEndpoint>(),
    isActive: boolean('is_active').notNull().default(true),
    priority: integer('priority').notNull().default(0),
    scopeImapAccountId: uuid('scope_imap_account_id').references(() => imapAccounts.id, {
      onDelete: 'set null',
    }),
    scopeCategoryId: uuid('scope_category_id').references(() => categories.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('routing_rules_priority_idx').on(table.priority),
    index('routing_rules_is_active_idx').on(table.isActive),
    index('routing_rules_active_priority_idx').on(table.isActive, table.priority),
  ],
);
