import { pgTable, uuid, varchar, text, timestamp, jsonb, uniqueIndex, index } from 'drizzle-orm/pg-core';
import { imapAccounts } from './imap-accounts.js';
import { childEmails } from './child-emails.js';

export const ingestedEmails = pgTable(
  'ingested_emails',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    imapAccountId: uuid('imap_account_id')
      .notNull()
      .references(() => imapAccounts.id, { onDelete: 'cascade' }),
    childEmailId: uuid('child_email_id')
      .notNull()
      .references(() => childEmails.id, { onDelete: 'cascade' }),
    messageId: varchar('message_id', { length: 995 }).notNull(),
    subject: varchar('subject', { length: 998 }).notNull(),
    sender: varchar('sender', { length: 320 }).notNull(),
    recipients: jsonb('recipients').notNull().$type<string[]>(),
    dateReceived: timestamp('date_received', { withTimezone: true }).notNull(),
    bodyText: text('body_text'),
    bodyHtml: text('body_html'),
    attachmentsRef: jsonb('attachments_ref').notNull().$type<string[]>().default([]),
    headers: jsonb('headers').notNull().$type<Record<string, string>>().default({}),
    rawSource: text('raw_source'),
    ingestedAt: timestamp('ingested_at', { withTimezone: true }).notNull().defaultNow(),
    deletedFromImapAt: timestamp('deleted_from_imap_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('ingested_emails_message_id_idx').on(table.messageId),
    index('ingested_emails_child_email_id_idx').on(table.childEmailId),
    index('ingested_emails_date_received_idx').on(table.dateReceived),
    index('ingested_emails_imap_account_id_idx').on(table.imapAccountId),
    index('ingested_emails_account_date_idx').on(table.imapAccountId, table.dateReceived),
  ],
);
