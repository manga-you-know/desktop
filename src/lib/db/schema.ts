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
    link: text("link").notNull(),
    currentCover: text("current_cover").notNull(),
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    status: text("status").$type<MangaStatus>().default("unknown"),
    type: text("type").default("manga"),
    covers: text("covers", { mode: "json" }).$type<string[]>().default([]),
    readingStatus: text("reading_status")
      .$type<ReadingStatus>()
      .default("unknown"),
    alternativeTitles: text("alternative_titles", { mode: "json" })
      .$type<string[]>()
      .default([]),
    genre: text("genre", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    language: text("language"),
    languageOptions: text("language_options", { mode: "json" }).$type<
      string[]
    >(),
    rating: real("grade"),
    author: text("author"),
    artist: text("artist"),
    inLibrary: integer("in_library", { mode: "boolean" }).default(false),
    isFavorite: integer("is_favorite", {
      mode: "boolean",
    }).default(false),
    isInitialized: integer("is_initialized", {
      mode: "boolean",
    }).default(false),
    description: text("description").default(""),
    readingTimeSeconds: integer("reading_time_seconds").notNull().default(0),
    lastFetched: integer("lastFetched", { mode: "timestamp" }).$defaultFn(
      () => new Date(),
    ),
    lastFetchedChapters: integer("lastFetchedChapters", {
      mode: "timestamp",
    }).default(sql`(unixepoch())`),
    updatedAt: integer("update_at", { mode: "timestamp" }).$defaultFn(
      () => new Date(),
    ),
    createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(
      () => new Date(),
    ),
    meta: text("meta", { mode: "json" })
      .$type<Record<string, any>>()
      .default({}),
  },
  (t) => [
    unique("uq_manga_source_source_id").on(t.source, t.sourceId),
    index("idx_manga_in_library").on(t.inLibrary),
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
    isRead: integer("is_read", { mode: "boolean" }).default(false),
    isFavorite: integer("is_favorite", { mode: "boolean" }).default(false),
    isDownloaded: integer("is_downloaded", { mode: "boolean" }).default(false),
    isHidden: integer("is_hidden", { mode: "boolean" }).default(false),
    pageCount: integer("page_count"),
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
    unique().on(t.sourceId, t.chapterId),
    index("idx_chapter_source_id").on(t.sourceId),
    index("idx_chapter_chapter_id").on(t.chapterId),
    index("idx_chapter_is_read").on(t.isRead),
    index("idx_chapter_is_hidden").on(t.isHidden),
    index("idx_chapter_read_at").on(t.readAt),
    index("idx_chapter_fetched_at").on(t.fetchedAt),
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
    source: text("source"),
    path: text("path").notNull(),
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
    index("idx_saved_panels_is_hidden").on(t.isHidden),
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
      .$defaultFn(() => Date.now().toString()),
    eventOrigin: text("event_origin").notNull().default("COMMON"),
    title: text("title").notNull(),
    level: text("level").$type<LogLevel>().notNull().default("NORMAL"),
    isFavorite: integer("is_favorite", { mode: "boolean" }).default(false),
    description: text("description").notNull(),
    note: text("note"),
    shouldNotify: integer("should_notify", { mode: "boolean" }).default(false),
    notifiedAt: integer("notified_at", { mode: "timestamp" }),
    loggedAt: integer("logged_at", { mode: "timestamp" }).$defaultFn(
      () => new Date(),
    ),
    meta: text("meta", { mode: "json" })
      .$type<Record<string, any>>()
      .default({}),
  },
  (t) => [
    index("idx_logs_kind").on(t.kind),
    index("idx_logs_logged_at").on(t.loggedAt),
    index("idx_logs_should_notify").on(t.shouldNotify),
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
