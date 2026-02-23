import { pgTable, uuid, varchar, timestamp, primaryKey, pgEnum, index } from 'drizzle-orm/pg-core';
import { categories } from './categories.js';
import { externalEntities } from './external-entities.js';

export const accessStatusEnum = pgEnum('access_status', ['RELEASED', 'HELD']);

export const categoryEntityAccess = pgTable(
  'category_entity_access',
  {
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    externalEntityId: uuid('external_entity_id')
      .notNull()
      .references(() => externalEntities.id, { onDelete: 'cascade' }),
    status: accessStatusEnum('status').notNull().default('HELD'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    updatedBy: varchar('updated_by', { length: 255 }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.categoryId, table.externalEntityId] }),
    index('category_entity_access_entity_status_idx').on(table.externalEntityId, table.status),
  ],
);
