import { pgTable, uuid, varchar, boolean, timestamp } from 'drizzle-orm/pg-core';

export const externalEntities = pgTable('external_entities', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
  apiKeyHash: varchar('api_key_hash', { length: 512 }).notNull().unique(),
  webhookUrl: varchar('webhook_url', { length: 2048 }),
  contactInfo: varchar('contact_info', { length: 1024 }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
