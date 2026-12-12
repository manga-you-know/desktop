-- No PRAGMA foreign_keys / defer_foreign_keys: sqlx runs this in a transaction, where they do nothing.
-- Rules this file follows:
--   * children are dropped before their parents and restored at the end
--   * every column in INSERT ... SELECT uses backticks, so a wrong name fails instead of
--     silently inserting the column name as text
--   * new tables that point at manga are created AFTER manga exists and is filled

-- 1. Back up and drop the children of favorite and mark
CREATE TABLE `__bak_readed` AS SELECT * FROM `readed`;
--> statement-breakpoint
CREATE TABLE `__bak_mark_favorites` AS SELECT * FROM `mark_favorites`;
--> statement-breakpoint
DROP TABLE `readed`;
--> statement-breakpoint
DROP TABLE `mark_favorites`;
--> statement-breakpoint

-- 2. Build manga directly from favorite (replaces the renames + __new_manga rebuild)
CREATE TABLE `manga` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`original_title` text NOT NULL,
	`slug` text NOT NULL,
	`link` text NOT NULL,
	`current_cover` text NOT NULL,
	`source` text NOT NULL,
	`source_id` text NOT NULL,
	`status` text DEFAULT 'unknown',
	`type` text DEFAULT 'manga',
	`covers` text DEFAULT '[]',
	`reading_status` text DEFAULT 'unknown',
	`alternative_titles` text DEFAULT '[]',
	`genre` text DEFAULT '[]' NOT NULL,
	`language` text,
	`language_options` text,
	`grade` real,
	`author` text,
	`artist` text,
	`in_library` integer DEFAULT false,
	`is_favorite` integer DEFAULT false,
	`is_initialized` integer DEFAULT false,
	`description` text DEFAULT '',
	`reading_time_seconds` integer DEFAULT 0 NOT NULL,
	`lastFetched` integer,
	`lastFetchedChapters` integer DEFAULT (unixepoch()),
	`update_at` integer,
	`created_at` integer,
	`meta` text DEFAULT '{}'
);
--> statement-breakpoint
INSERT INTO `manga` (
	`id`, `title`, `original_title`, `slug`, `link`, `current_cover`, `source`, `source_id`,
	`status`, `type`, `covers`, `reading_status`, `alternative_titles`, `genre`,
	`language`, `language_options`, `grade`, `author`, `artist`,
	`in_library`, `is_favorite`, `is_initialized`, `description`, `reading_time_seconds`,
	`lastFetched`, `lastFetchedChapters`, `update_at`, `created_at`, `meta`
)
SELECT
	`id`,
	`name`,                      -- title
	`name`,                      -- original_title (new, NOT NULL: starts equal to title)
	`folder_name`,               -- slug
	`link`,
	`cover`,                     -- current_cover
	`source`,
	`source_id`,
	'unknown',                   -- status
	`type`,
	'[]',                        -- covers
	'unknown',                   -- reading_status
	CASE
		WHEN json_valid(`extra_name`) AND json_type(`extra_name`) = 'array' THEN `extra_name`
		WHEN `extra_name` IS NULL OR `extra_name` = '' THEN '[]'
		ELSE json_array(`extra_name`)
	END,                         -- alternative_titles (old plain text becomes a JSON array)
	'[]',                        -- genre
	NULL,                        -- language
	NULL,                        -- language_options
	`grade`,
	`author`,
	NULL,                        -- artist
	1,                           -- in_library: everything in the old table was a favorite
	CASE WHEN `is_ultra_favorite` = 'true' THEN 1 ELSE 0 END,   -- is_favorite (only the text true counts)
	0,                           -- is_initialized
	`description`,
	0,                           -- reading_time_seconds
	NULL,                        -- lastFetched
	NULL,                        -- lastFetchedChapters
	NULL,                        -- update_at
	unixepoch(),                 -- created_at
	'{}'                         -- meta
FROM `favorite`;
--> statement-breakpoint
DROP TABLE `favorite`;
--> statement-breakpoint

-- 3. Rebuild mark (no user_id)
CREATE TABLE `__new_mark` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`color` text DEFAULT ''
);
--> statement-breakpoint
INSERT INTO `__new_mark` (`id`, `name`, `color`) SELECT `id`, `name`, `color` FROM `mark`;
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
	FOREIGN KEY (`favorite_id`) REFERENCES `manga`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
-- The old readed table had no unique constraint, so remove duplicates (keeps the oldest row)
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
	PRIMARY KEY(`mark_id`, `favorite_id`),
	FOREIGN KEY (`mark_id`) REFERENCES `mark`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`favorite_id`) REFERENCES `manga`(`id`) ON UPDATE no action ON DELETE cascade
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

-- 8. New tables (all of them can point at manga now)
CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`icon_url` text,
	`sort_index` integer,
	`is_pinned` integer DEFAULT false,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`meta` text DEFAULT '{}'
);
--> statement-breakpoint
CREATE TABLE `categories_mangas` (
	`category_id` integer NOT NULL,
	`manga_id` integer NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`sort_index` integer,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_categories_mangas_manga_id` ON `categories_mangas` (`manga_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_mangas_category_id_manga_id_unique` ON `categories_mangas` (`category_id`,`manga_id`);
--> statement-breakpoint
CREATE TABLE `chapter` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`manga_id` integer,
	`source` text NOT NULL,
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
	`fetched_at` integer DEFAULT (unixepoch()) NOT NULL,
	`uploadDate` integer DEFAULT (unixepoch()) NOT NULL,
	`meta` text DEFAULT '{}',
	FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON UPDATE no action ON DELETE set null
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
--> statement-breakpoint
CREATE TABLE `groups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`icon_url` text,
	`sort_index` integer,
	`is_pinned` integer DEFAULT false,
	`filters` text DEFAULT '[]',
	`orders` text DEFAULT '[]',
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`meta` text DEFAULT '{}'
);
--> statement-breakpoint
CREATE TABLE `logs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`event_id` text NOT NULL,
	`event_origin` text DEFAULT 'COMMON' NOT NULL,
	`title` text NOT NULL,
	`level` text DEFAULT 'NORMAL' NOT NULL,
	`is_favorite` integer DEFAULT false,
	`description` text NOT NULL,
	`note` text,
	`should_notify` integer DEFAULT false,
	`notified_at` integer,
	`logged_at` integer,
	`meta` text DEFAULT '{}'
);
--> statement-breakpoint
CREATE INDEX `idx_logs_kind` ON `logs` (`kind`);
--> statement-breakpoint
CREATE INDEX `idx_logs_logged_at` ON `logs` (`logged_at`);
--> statement-breakpoint
CREATE INDEX `idx_logs_should_notify` ON `logs` (`should_notify`);
--> statement-breakpoint
CREATE TABLE `saved_panels` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`manga_id` integer,
	`chapter_id` integer,
	`source` text,
	`path` text NOT NULL,
	`title` text,
	`note` text,
	`page` text,
	`manga_title` text,
	`chapter_title` text,
	`chapter_number` text,
	`is_favorite` integer DEFAULT false,
	`is_hidden` integer DEFAULT false,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`meta` text DEFAULT '{}',
	FOREIGN KEY (`manga_id`) REFERENCES `manga`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapter`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_saved_panels_manga_id` ON `saved_panels` (`manga_id`);
--> statement-breakpoint
CREATE INDEX `idx_saved_panels_is_favorite` ON `saved_panels` (`is_favorite`);
--> statement-breakpoint
CREATE INDEX `idx_saved_panels_is_hidden` ON `saved_panels` (`is_hidden`);
