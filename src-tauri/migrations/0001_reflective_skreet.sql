-- No PRAGMA foreign_keys / defer_foreign_keys here: sqlx runs this in a transaction.
-- Order matters: children are dropped first, parents rebuilt, user dropped, children restored.

-- 1. Back up and drop the child tables
CREATE TABLE `__bak_readed` AS SELECT * FROM `readed`;
--> statement-breakpoint
CREATE TABLE `__bak_mark_favorites` AS SELECT * FROM `mark_favorites`;
--> statement-breakpoint
DROP TABLE `readed`;
--> statement-breakpoint
DROP TABLE `mark_favorites`;
--> statement-breakpoint

-- 2. Rebuild favorite (new shape, no user_id)
CREATE TABLE `__new_favorite` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`folder_name` text NOT NULL,
	`link` text NOT NULL,
	`current_cover` text NOT NULL,
	`source` text NOT NULL,
	`source_id` text NOT NULL,
	`status` text DEFAULT 'unknown',
	`type` text DEFAULT 'manga',
	`covers` text DEFAULT '[]',
	`reading_status` text DEFAULT 'unknown',
	`extra_name` text DEFAULT '[]',
	`genre` text DEFAULT '[]' NOT NULL,
	`language` text,
	`language_options` text,
	`grade` real,
	`author` text,
	`artist` text,
	`is_ultra_favorite` integer DEFAULT false,
	`description` text DEFAULT '',
	`lastFetched` integer,
	`lastFetchedChapters` integer,
	`update_at` integer,
	`created_at` integer,
	`meta` text DEFAULT '{}'
);
--> statement-breakpoint
INSERT INTO `__new_favorite`
  (`id`, `name`, `folder_name`, `link`, `current_cover`, `source`, `source_id`, `status`,
   `type`, `covers`, `reading_status`, `extra_name`, `genre`, `language`, `language_options`,
   `grade`, `author`, `artist`, `is_ultra_favorite`, `description`, `lastFetched`,
   `lastFetchedChapters`, `update_at`, `created_at`, `meta`)
SELECT
  `id`, `name`, `folder_name`, `link`,
  `cover`,
  `source`, `source_id`, `status`, `type`,
  '[]',
  'unknown',
  CASE WHEN json_valid(`extra_name`) THEN `extra_name`
       WHEN `extra_name` IS NULL OR `extra_name` = '' THEN '[]'
       ELSE json_array(`extra_name`) END,
  '[]',
  NULL, NULL,
  `grade`, `author`, NULL, `is_ultra_favorite`, `description`,
  NULL, NULL, NULL,
  unixepoch(),
  '{}'
FROM `favorite`;
--> statement-breakpoint
DROP TABLE `favorite`;
--> statement-breakpoint
ALTER TABLE `__new_favorite` RENAME TO `favorite`;
--> statement-breakpoint

-- 3. Rebuild mark (no user_id)
CREATE TABLE `__new_mark` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT ''
);
--> statement-breakpoint
INSERT INTO `__new_mark`("id", "name", "color") SELECT "id", "name", "color" FROM `mark`;
--> statement-breakpoint
DROP TABLE `mark`;
--> statement-breakpoint
ALTER TABLE `__new_mark` RENAME TO `mark`;
--> statement-breakpoint

-- 4. Nothing references user anymore
DROP TABLE `user`;
--> statement-breakpoint

-- 5. Recreate readed and restore its data
CREATE TABLE `readed` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chapter_id` text NOT NULL,
	`source` text NOT NULL,
	`language` text DEFAULT 'default',
	`favorite_id` integer,
	FOREIGN KEY (`favorite_id`) REFERENCES `favorite`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
-- Remove duplicates so the unique index below can be built (keeps the oldest row)
DELETE FROM `__bak_readed`
WHERE `id` NOT IN (
	SELECT MIN(`id`) FROM `__bak_readed`
	GROUP BY `chapter_id`, `source`, `language`, `favorite_id`
);
--> statement-breakpoint
INSERT INTO `readed` (`id`, `chapter_id`, `source`, `language`, `favorite_id`)
	SELECT `id`, `chapter_id`, `source`, `language`, `favorite_id` FROM `__bak_readed`;
--> statement-breakpoint
CREATE INDEX `idx_readed_favorite_id` ON `readed` (`favorite_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_readed_composite` ON `readed` (`chapter_id`,`source`,`language`,`favorite_id`);
--> statement-breakpoint

-- 6. Recreate mark_favorites and restore its data
CREATE TABLE `mark_favorites` (
	`mark_id` integer NOT NULL,
	`favorite_id` integer NOT NULL,
	PRIMARY KEY (`mark_id`, `favorite_id`),
	FOREIGN KEY (`mark_id`) REFERENCES `mark`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`favorite_id`) REFERENCES `favorite`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
INSERT INTO `mark_favorites` (`mark_id`, `favorite_id`)
	SELECT `mark_id`, `favorite_id` FROM `__bak_mark_favorites`;
--> statement-breakpoint
CREATE INDEX `idx_mark_favorites_mark_id` ON `mark_favorites` (`mark_id`);
--> statement-breakpoint
CREATE INDEX `idx_mark_favorites_favorite_id` ON `mark_favorites` (`favorite_id`);
--> statement-breakpoint

-- 7. Drop the backups
DROP TABLE `__bak_readed`;
--> statement-breakpoint
DROP TABLE `__bak_mark_favorites`;
--> statement-breakpoint

-- 8. New chapter table
CREATE TABLE `chapter` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`favorite_id` integer,
	`source_id` text NOT NULL,
	`chapter_id` text NOT NULL,
	`chapter_title` text,
	`chapter_number` text,
	`language` text,
	`scanlator` text,
	`real_url` text,
	`source_order` integer DEFAULT 0 NOT NULL,
	`is_read` integer DEFAULT false,
	`is_favorite` integer DEFAULT false,
	`is_downloaded` integer DEFAULT false,
	`is_hidden` integer DEFAULT false,
	`page_count` integer,
	`read_at` integer,
	`fetched_at` integer NOT NULL,
	`uploadDate` integer NOT NULL,
	`meta` text DEFAULT '{}',
	FOREIGN KEY (`favorite_id`) REFERENCES `favorite`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_chapter_source_id` ON `chapter` (`source_id`);
--> statement-breakpoint
CREATE INDEX `idx_chapter_chapter_id` ON `chapter` (`chapter_id`);
--> statement-breakpoint
CREATE INDEX `idx_chapter_is_read` ON `chapter` (`is_read`);
--> statement-breakpoint
CREATE INDEX `idx_chapter_is_hidden` ON `chapter` (`is_hidden`);
--> statement-breakpoint
CREATE INDEX `idx_chapter_read_at` ON `chapter` (`read_at`);
--> statement-breakpoint
CREATE INDEX `idx_chapter_fetched_at` ON `chapter` (`fetched_at`);
--> statement-breakpoint
CREATE UNIQUE INDEX `chapter_source_id_chapter_id_unique` ON `chapter` (`source_id`,`chapter_id`);
