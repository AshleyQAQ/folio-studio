CREATE TABLE `auth_rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`reset_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `auth_rate_limits_expiry` ON `auth_rate_limits` (`reset_at`);--> statement-breakpoint
CREATE TABLE `auth_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `auth_sessions_user` ON `auth_sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `auth_sessions_expiry` ON `auth_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`name` text NOT NULL,
	`bio` text DEFAULT '' NOT NULL,
	`avatar_color` text DEFAULT '#a65139' NOT NULL,
	`password_hash` text NOT NULL,
	`recovery_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`username`);--> statement-breakpoint
CREATE TABLE `community_comments` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`user_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_comments_post` ON `community_comments` (`post_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `community_comments_user` ON `community_comments` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `community_downloads` (
	`post_id` text NOT NULL,
	`request_id` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`post_id`, `request_id`)
);
--> statement-breakpoint
CREATE TABLE `community_post_photos` (
	`post_id` text NOT NULL,
	`photo_id` text NOT NULL,
	PRIMARY KEY(`post_id`, `photo_id`)
);
--> statement-breakpoint
CREATE INDEX `community_post_photo` ON `community_post_photos` (`photo_id`);--> statement-breakpoint
CREATE TABLE `community_posts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`book_id` text NOT NULL,
	`title` text NOT NULL,
	`caption` text NOT NULL,
	`category` text NOT NULL,
	`allow_download` integer DEFAULT 0 NOT NULL,
	`snapshot` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_book_unique` ON `community_posts` (`book_id`);--> statement-breakpoint
CREATE INDEX `community_posts_owner` ON `community_posts` (`owner`);--> statement-breakpoint
CREATE INDEX `community_posts_created` ON `community_posts` (`created_at`,`id`);--> statement-breakpoint
CREATE TABLE `community_rate_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_rate_expiry` ON `community_rate_limits` (`expires_at`);--> statement-breakpoint
CREATE TABLE `community_reactions` (
	`post_id` text NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`post_id`, `user_id`, `kind`)
);
--> statement-breakpoint
CREATE INDEX `community_reactions_user` ON `community_reactions` (`user_id`,`kind`);--> statement-breakpoint
CREATE TABLE `community_reports` (
	`post_id` text NOT NULL,
	`user_id` text NOT NULL,
	`reason` text NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`post_id`, `user_id`)
);
