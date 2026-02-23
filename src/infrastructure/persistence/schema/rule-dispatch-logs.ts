import { pgTable, uuid, varchar, integer, timestamp, pgEnum, index } from 'drizzle-orm/pg-core';
import { ingestedEmails } from './ingested-emails.js';
import { routingRules } from './routing-rules.js';

export const dispatchStatusEnum = pgEnum('dispatch_status', [
  'SUCCESS',
  'FAILED',
  'RETRYING',
  'DEAD_LETTERED',
]);

export const ruleDispatchLogs = pgTable(
  'rule_dispatch_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ingestedEmailId: uuid('ingested_email_id')
      .notNull()
      .references(() => ingestedEmails.id, { onDelete: 'cascade' }),
    routingRuleId: uuid('routing_rule_id')
      .notNull()
      .references(() => routingRules.id, { onDelete: 'cascade' }),
    status: dispatchStatusEnum('status').notNull(),
    httpStatusCode: integer('http_status_code'),
    latencyMs: integer('latency_ms'),
    responseSummary: varchar('response_summary', { length: 2048 }),
    errorMessage: varchar('error_message', { length: 2048 }),
    attemptNumber: integer('attempt_number').notNull(),
    dispatchedAt: timestamp('dispatched_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('rule_dispatch_logs_email_id_idx').on(table.ingestedEmailId),
    index('rule_dispatch_logs_rule_id_idx').on(table.routingRuleId),
    index('rule_dispatch_logs_rule_status_idx').on(table.routingRuleId, table.status),
  ],
);
