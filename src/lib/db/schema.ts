import {
  sqliteTable,
  integer,
  text,
  real,
  unique,
  primaryKey,
  index,
} from "drizzle-orm/sqlite-core";
import { relations } from "drizzle-orm";

export const users = sqliteTable("user", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").unique(),
  username: text("username").notNull(),
  icon: text("icon").default("https://cdn.discordapp.com/embed/avatars/0.png"),
  password: text("password").default(""),
  isAuthenticated: integer("is_authenticated", { mode: "boolean" }).default(
    false,
  ),
});

export const favorites = sqliteTable(
  "favorite",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .default(1)
      .references(() => users.id),
    name: text("name").notNull(),
    folderName: text("folder_name").notNull(),
    link: text("link").notNull(),
    cover: text("cover").notNull(),
    source: text("source").notNull(),
    sourceId: text("source_id").notNull(),
    type: text("type").default("manga"),
    status: text("status").default("on hold"),
    extraName: text("extra_name").default(""),
    titleColor: text("title_color").default(""),
    cardColor: text("card_color").default(""),
    grade: real("grade").default(0),
    anilistId: text("anilist_id").default(""),
    malId: text("mal_id").default(""),
    author: text("author").default("Unknow"),
    isUltraFavorite: integer("is_ultra_favorite", {
      mode: "boolean",
    }).default(false),
    description: text("description").default(""),
  },
  (t) => [
    unique().on(t.sourceId, t.source, t.type, t.userId),
    index("idx_favorite_user_id").on(t.userId),
  ],
);

export const marks = sqliteTable("mark", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id),
  color: text("color").default(""),
});

export const readed = sqliteTable(
  "readed",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    chapterId: text("chapter_id").notNull(),
    source: text("source").notNull(),
    language: text("language").default("default"),
    favoriteId: integer("favorite_id")
      .notNull()
      .references(() => favorites.id),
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

export const chapters = sqliteTable(
  "chapter",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    favoriteId: integer("favorite_id").references(() => favorites.id),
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
    pageCount: integer("page_cout"),
    readAt: integer("read_at", { mode: "timestamp" }),
    fetchedAt: integer("fetched_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    uploadDate: integer("uploadDate", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date(0)),
  },
  (t) => [
    index("idx_chapter_source_id").on(t.sourceId),
    index("idx_chapter_chapter_id").on(t.chapterId),
    index("idx_chapter_is_read").on(t.isRead),
    index("idx_chapter_is_hidden").on(t.isHidden),
    index("idx_chapter_read_at").on(t.readAt),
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
      .references(() => favorites.id),
  },
  (t) => [
    primaryKey({ columns: [t.markId, t.favoriteId] }),
    index("idx_mark_favorites_mark_id").on(t.markId),
    index("idx_mark_favorites_favorite_id").on(t.favoriteId),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  favorites: many(favorites),
  marks: many(marks),
}));

export const favoritesRelations = relations(favorites, ({ one, many }) => ({
  user: one(users, {
    fields: [favorites.userId],
    references: [users.id],
  }),
  readedChapters: many(readed),
  markLinks: many(markFavorites),
}));

export const marksRelations = relations(marks, ({ one, many }) => ({
  user: one(users, {
    fields: [marks.userId],
    references: [users.id],
  }),
  favoriteLinks: many(markFavorites),
}));

export const readedRelations = relations(readed, ({ one }) => ({
  favorite: one(favorites, {
    fields: [readed.favoriteId],
    references: [favorites.id],
  }),
}));

export const markFavoritesRelations = relations(markFavorites, ({ one }) => ({
  mark: one(marks, {
    fields: [markFavorites.markId],
    references: [marks.id],
  }),
  favorite: one(favorites, {
    fields: [markFavorites.favoriteId],
    references: [favorites.id],
  }),
}));
