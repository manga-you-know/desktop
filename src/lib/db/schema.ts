import {
  sqliteTable,
  integer,
  text,
  real,
  unique,
  primaryKey,
  index,
} from "drizzle-orm/sqlite-core";
import { relations, sql } from "drizzle-orm";
import type { MangaStatus, ReadingStatus } from "@/types/status";

export const mangas = sqliteTable(
  "manga",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    originalTitle: text("original_title").notNull(),
    slug: text("slug").notNull(),
    realUrl: text("real_url").notNull(),
    currentCover: text("current_cover").notNull(),
    originalCover: text("original_cover").notNull(),
    covers: text("covers", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    status: text("status").$type<MangaStatus>().default("unknown"),
    type: text("type").default("manga"),
    readingStatus: text("reading_status")
      .$type<ReadingStatus>()
      .default("unknown"),
    alternativeTitles: text("alternative_titles", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    genre: text("genre", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    language: text("language"),
    languageOptions: text("language_options", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    rating: real("grade"),
    author: text("author"),
    artist: text("artist"),
    chaptersCount: integer("chapters_count").notNull().default(0),
    unreadCount: integer("unread_count").notNull().default(0),
    bookmarkedCount: integer("bookmarked_count").notNull().default(0),
    favoriteCount: integer("favorite_count").notNull().default(0),
    downloadCount: integer("download_count").notNull().default(0),
    inLibrary: integer("in_library", { mode: "boolean" }).default(false),
    isHidden: integer("is_hidden", { mode: "boolean" }).default(false),
    autoUpdate: integer("auto_update", { mode: "boolean" }).default(false),
    notifyUpdate: integer("notify_update", { mode: "boolean" }).default(false),
    isAnonymous: integer("is_anonymous", { mode: "boolean" }).default(false),
    isFavorite: integer("is_favorite", {
      mode: "boolean",
    }).default(false),
    isInitialized: integer("is_initialized", {
      mode: "boolean",
    }).default(false),
    description: text("description").default(""),
    readingTimeSeconds: integer("reading_time_seconds").notNull().default(0),
    lastFetched: integer("lastFetched", { mode: "timestamp" }),
    lastFetchedChapters: integer("lastFetchedChapters", {
      mode: "timestamp",
    }),
    updatedAt: integer("update_at", { mode: "timestamp" }).default(
      sql`(unixepoch())`,
    ),
    inLibraryAt: integer("in_library_at", { mode: "timestamp" }),
    createdAt: integer("created_at", { mode: "timestamp" }).default(
      sql`(unixepoch())`,
    ),
    meta: text("meta", { mode: "json" })
      .$type<Record<string, any>>()
      .default({}),
  },
  (t) => [
    unique("uq_manga_source_source_id").on(t.source, t.sourceId),
    index("idx_manga_library_added").on(t.inLibrary, t.inLibraryAt),
  ],
);

export const chapters = sqliteTable(
  "chapter",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mangaId: integer("manga_id").references(() => mangas.id, {
      onDelete: "set null",
    }),
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    chapterId: text("chapter_id").notNull(),
    chapterTitle: text("chapter_title"),
    chapterNumber: text("chapter_number"),
    language: text("language"),
    scanlator: text("scanlator"),
    realUrl: text("real_url"),
    sourceOrder: integer("source_order").notNull().default(0),
    inSource: integer("in_source", { mode: "boolean" }).default(true),
    isRead: integer("is_read", { mode: "boolean" }).default(false),
    isBookmarked: integer("is_bookmarked", { mode: "boolean" }).default(false),
    isFavorite: integer("is_favorite", { mode: "boolean" }).default(false),
    isAnonymous: integer("is_anonymous", { mode: "boolean" }).default(false),
    isDownloaded: integer("is_downloaded", { mode: "boolean" }).default(false),
    isHidden: integer("is_hidden", { mode: "boolean" }).default(false),
    pageCount: integer("page_count"),
    sortIndex: integer("sort_index"),
    readAt: integer("read_at", { mode: "timestamp" }),
    fetchedAt: integer("fetched_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    uploadDate: integer("uploadDate", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    meta: text("meta", { mode: "json" })
      .$type<Record<string, any>>()
      .default({}),
  },
  (t) => [
    unique("uq_chapter_source_source_id_chapter_id").on(
      t.source,
      t.sourceId,
      t.chapterId,
    ),
    index("idx_chapter_manga_id_order").on(t.mangaId, t.sourceOrder),
    index("idx_chapter_chapter_id").on(t.chapterId),
    index("idx_chapter_read_at").on(t.readAt),
  ],
);

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description"),
  iconUrl: text("icon_url"),
  sortIndex: integer("sort_index"),
  isPinned: integer("is_pinned", { mode: "boolean" }).default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  meta: text("meta", { mode: "json" }).$type<Record<string, any>>().default({}),
});

export const categoriesMangas = sqliteTable(
  "categories_mangas",
  {
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    mangaId: integer("manga_id")
      .notNull()
      .references(() => mangas.id, {
        onDelete: "cascade",
      }),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    sortIndex: integer("sort_index"),
  },
  (t) => [
    unique().on(t.categoryId, t.mangaId),
    index("idx_categories_mangas_manga_id").on(t.mangaId),
  ],
);

export const groups = sqliteTable("groups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description"),
  iconUrl: text("icon_url"),
  sortIndex: integer("sort_index"),
  isPinned: integer("is_pinned", { mode: "boolean" }).default(false),
  filters: text("filters", { mode: "json" })
    .$type<Record<string, Record<string, any>>[]>()
    .default([]),
  ordersBy: text("orders", { mode: "json" })
    .$type<Record<string, string>[]>()
    .default([]),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  meta: text("meta", { mode: "json" }).$type<Record<string, any>>().default({}),
});

export const savedPanels = sqliteTable(
  "saved_panels",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    mangaId: integer("manga_id").references(() => mangas.id, {
      onDelete: "set null",
    }),
    chapterId: integer("chapter_id").references(() => chapters.id, {
      onDelete: "set null",
    }),
    path: text("path").notNull(),
    source: text("source"),
    title: text("title"),
    note: text("note"),
    page: text("page"),
    mangaTitle: text("manga_title"),
    chapterTitle: text("chapter_title"),
    chapterNumber: text("chapter_number"),
    // isCropped: integer("is_cropped", { mode: "boolean" }).default(false),
    isFavorite: integer("is_favorite", { mode: "boolean" }).default(false),
    isHidden: integer("is_hidden", { mode: "boolean" }).default(false),
    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
    meta: text("meta", { mode: "json" })
      .$type<Record<string, any>>()
      .default({}),
  },
  (t) => [
    index("idx_saved_panels_manga_id").on(t.mangaId),
    index("idx_saved_panels_is_favorite").on(t.isFavorite),
  ],
);

type LogLevel = "LOW" | "NORMAL" | "HIGH" | "WARNING" | "ERROR";
type LogKind = "NEW_CHAPTERS" | "FETCH_ERROR";

export const logs = sqliteTable(
  "logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind").$type<LogKind>().notNull(),
    eventId: text("event_id")
      .notNull()
      .default(sql`(lower(hex(randomblob(8))))`),
    eventOrigin: text("event_origin").notNull().default("COMMON"),
    title: text("title").notNull(),
    level: text("level").$type<LogLevel>().notNull().default("NORMAL"),
    isFavorite: integer("is_favorite", { mode: "boolean" }).default(false),
    description: text("description").notNull(),
    note: text("note"),
    shouldNotify: integer("should_notify", { mode: "boolean" }).default(false),
    notifiedAt: integer("notified_at", { mode: "timestamp" }),
    loggedAt: integer("logged_at", { mode: "timestamp" }).default(
      sql`(unixepoch())`,
    ),
    meta: text("meta", { mode: "json" })
      .$type<Record<string, any>>()
      .default({}),
  },
  (t) => [
    index("idx_logs_kind").on(t.kind),
    index("idx_logs_logged_at").on(t.loggedAt),
  ],
);

export const marks = sqliteTable("mark", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  /* userId: integer("user_id")
    .notNull()
    .references(() => users.id), */
  color: text("color").default(""),
});

export const readed = sqliteTable(
  "readed",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    chapterId: text("chapter_id").notNull(),
    source: text("source").notNull(),
    language: text("language").default("default"),
    favoriteId: integer("favorite_id").references(() => mangas.id, {
      onDelete: "no action",
    }),
  },
  (t) => [
    unique("idx_readed_composite").on(
      t.chapterId,
      t.source,
      t.language,
      t.favoriteId,
    ),
    index("idx_readed_favorite_id").on(t.favoriteId),
  ],
);

export const markFavorites = sqliteTable(
  "mark_favorites",
  {
    markId: integer("mark_id")
      .notNull()
      .references(() => marks.id),
    favoriteId: integer("favorite_id")
      .notNull()
      .references(() => mangas.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.markId, t.favoriteId] }),
    index("idx_mark_favorites_mark_id").on(t.markId),
    index("idx_mark_favorites_favorite_id").on(t.favoriteId),
  ],
);

export const mangasRelations = relations(mangas, ({ many }) => ({
  chapters: many(chapters),
  readedChapters: many(readed),
  markLinks: many(markFavorites),
  categoryLinks: many(categoriesMangas),
  savedPanels: many(savedPanels),
}));

export const chaptersRelations = relations(chapters, ({ one, many }) => ({
  manga: one(mangas, {
    fields: [chapters.mangaId],
    references: [mangas.id],
  }),
  savedPanels: many(savedPanels),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  mangaLinks: many(categoriesMangas),
}));

export const categoriesMangasRelations = relations(
  categoriesMangas,
  ({ one }) => ({
    category: one(categories, {
      fields: [categoriesMangas.categoryId],
      references: [categories.id],
    }),
    manga: one(mangas, {
      fields: [categoriesMangas.mangaId],
      references: [mangas.id],
    }),
  }),
);

export const savedPanelsRelations = relations(savedPanels, ({ one }) => ({
  manga: one(mangas, {
    fields: [savedPanels.mangaId],
    references: [mangas.id],
  }),
  chapter: one(chapters, {
    fields: [savedPanels.chapterId],
    references: [chapters.id],
  }),
}));

export const marksRelations = relations(marks, ({ many }) => ({
  mangaLinks: many(markFavorites),
}));

export const readedRelations = relations(readed, ({ one }) => ({
  manga: one(mangas, {
    fields: [readed.favoriteId],
    references: [mangas.id],
  }),
}));

export const markFavoritesRelations = relations(markFavorites, ({ one }) => ({
  mark: one(marks, {
    fields: [markFavorites.markId],
    references: [marks.id],
  }),
  manga: one(mangas, {
    fields: [markFavorites.favoriteId],
    references: [mangas.id],
  }),
}));
