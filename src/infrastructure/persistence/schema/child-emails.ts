import { pgTable, uuid, varchar, boolean, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { imapAccounts } from './imap-accounts.js';

export const childEmails = pgTable(
  'child_emails',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    address: varchar('address', { length: 320 }).notNull(),
    displayName: varchar('display_name', { length: 255 }),
    notes: varchar('notes', { length: 1024 }),
    imapAccountId: uuid('imap_account_id')
      .notNull()
      .references(() => imapAccounts.id, { onDelete: 'cascade' }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('child_emails_address_idx').on(table.address)],
);
