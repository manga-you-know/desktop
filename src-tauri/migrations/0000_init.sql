CREATE TABLE IF NOT EXISTS `favorite` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer DEFAULT 1,
	`name` text NOT NULL,
	`folder_name` text NOT NULL,
	`link` text NOT NULL,
	`cover` text NOT NULL,
	`source` text NOT NULL,
	`source_id` text NOT NULL,
	`type` text DEFAULT 'manga',
	`status` text DEFAULT 'on hold',
	`extra_name` text DEFAULT '',
	`title_color` text DEFAULT '',
	`card_color` text DEFAULT '',
	`grade` real DEFAULT 0,
	`anilist_id` text DEFAULT '',
	`mal_id` text DEFAULT '',
	`author` text DEFAULT 'Unknow',
	`is_ultra_favorite` integer DEFAULT false,
	`description` text DEFAULT '',
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_favorite_user_id` ON `favorite` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `favorite_source_id_source_type_user_id_unique` ON `favorite` (`source_id`,`source`,`type`,`user_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `mark_favorites` (
	`mark_id` integer NOT NULL,
	`favorite_id` integer NOT NULL,
	PRIMARY KEY(`mark_id`, `favorite_id`),
	FOREIGN KEY (`mark_id`) REFERENCES `mark`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`favorite_id`) REFERENCES `favorite`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_mark_favorites_mark_id` ON `mark_favorites` (`mark_id`);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_mark_favorites_favorite_id` ON `mark_favorites` (`favorite_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `mark` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`user_id` integer NOT NULL,
	`color` text DEFAULT '',
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `readed` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chapter_id` text NOT NULL,
	`source` text NOT NULL,
	`language` text DEFAULT 'default',
	`favorite_id` integer NOT NULL,
	FOREIGN KEY (`favorite_id`) REFERENCES `favorite`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_readed_favorite_id` ON `readed` (`favorite_id`);--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `idx_readed_composite` ON `readed` (`chapter_id`,`source`,`language`,`favorite_id`);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `user` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`email` text,
	`username` text NOT NULL,
	`icon` text DEFAULT 'https://cdn.discordapp.com/embed/avatars/0.png',
	`password` text DEFAULT '',
	`is_authenticated` integer DEFAULT false
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `user_email_unique` ON `user` (`email`);