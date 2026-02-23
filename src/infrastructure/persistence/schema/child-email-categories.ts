import { pgTable, uuid, primaryKey, timestamp, index } from 'drizzle-orm/pg-core';
import { childEmails } from './child-emails.js';
import { categories } from './categories.js';

export const childEmailCategories = pgTable(
  'child_email_categories',
  {
    childEmailId: uuid('child_email_id')
      .notNull()
      .references(() => childEmails.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.childEmailId, table.categoryId] }),
    index('child_email_categories_category_id_idx').on(table.categoryId),
  ],
);
