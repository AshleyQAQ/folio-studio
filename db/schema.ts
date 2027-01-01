import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
export * from './auth-schema';
export * from './community-schema';

export const photos = sqliteTable('photos', {
  id: text('id').primaryKey(), owner: text('owner').notNull(),
  title: text('title').notNull(), category: text('category').notNull().default('未分类'),
  favorite: integer('favorite').notNull().default(0),
  width: integer('width').notNull(), height: integer('height').notNull(),
  originalKey: text('original_key'), previewKey: text('preview_key'),
  demoFile: text('demo_file'), mime: text('mime').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [index('photos_owner').on(t.owner)]);

export const books = sqliteTable('books', {
  id: text('id').primaryKey(), owner: text('owner').notNull(),
  title: text('title').notNull(), content: text('content').notNull(),
  shareToken: text('share_token').unique(),
  createdAt: text('created_at').notNull(), updatedAt: text('updated_at').notNull(),
}, t => [index('books_owner').on(t.owner)]);

export const labels = sqliteTable('labels', {
  id: text('id').primaryKey(), owner: text('owner').notNull(),
  photoId: text('photo_id').notNull(), title: text('title').notNull(),
  config: text('config').notNull(), createdAt: text('created_at').notNull(),
}, t => [index('labels_owner').on(t.owner)]);
