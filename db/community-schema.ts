import {sqliteTable, text, integer, index, primaryKey, uniqueIndex} from 'drizzle-orm/sqlite-core';

// Publication is an explicit snapshot, separate from the author's private book.
export const communityPosts = sqliteTable('community_posts', {
  id: text('id').primaryKey(),
  owner: text('owner').notNull(),
  bookId: text('book_id').notNull(),
  title: text('title').notNull(),
  caption: text('caption').notNull(),
  category: text('category').notNull(),
  allowDownload: integer('allow_download').notNull().default(0),
  snapshot: text('snapshot').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [uniqueIndex('community_book_unique').on(t.bookId), index('community_posts_owner').on(t.owner), index('community_posts_created').on(t.createdAt, t.id)]);

export const communityPostPhotos = sqliteTable('community_post_photos', {
  postId: text('post_id').notNull(),
  photoId: text('photo_id').notNull(),
}, t => [primaryKey({columns:[t.postId,t.photoId]}),index('community_post_photo').on(t.photoId)]);

export const communityReactions = sqliteTable('community_reactions', {
  postId: text('post_id').notNull(),
  userId: text('user_id').notNull(),
  kind: text('kind').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [primaryKey({columns:[t.postId,t.userId,t.kind]}),index('community_reactions_user').on(t.userId,t.kind)]);

export const communityComments = sqliteTable('community_comments', {
  id: text('id').primaryKey(),
  postId: text('post_id').notNull(),
  userId: text('user_id').notNull(),
  body: text('body').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [index('community_comments_post').on(t.postId,t.createdAt,t.id),index('community_comments_user').on(t.userId,t.createdAt)]);

export const communityReports = sqliteTable('community_reports', {
  postId: text('post_id').notNull(),
  userId: text('user_id').notNull(),
  reason: text('reason').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [primaryKey({columns:[t.postId,t.userId]})]);

export const communityDownloads = sqliteTable('community_downloads', {
  postId: text('post_id').notNull(),
  requestId: text('request_id').notNull(),
  createdAt: text('created_at').notNull(),
}, t => [primaryKey({columns:[t.postId,t.requestId]})]);

export const communityRateLimits = sqliteTable('community_rate_limits', {
  key: text('key').primaryKey(),
  hits: integer('hits').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, t => [index('community_rate_expiry').on(t.expiresAt)]);
