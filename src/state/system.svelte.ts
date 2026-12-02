import type { Favorite } from "@/types";
import { OpenedObject, ValueState } from "./classes.svelte";
import { db, favorites } from "@/lib/db";
import type { NewFavorite } from "@/types/favorite";
import { eq } from "drizzle-orm";

/* export const openedMangas = new ValueState<Record<string, Favorite>>({
  value: {},
}); */

class DBHelper {
  rawMangas = $state<Favorite[]>([]);
  libraryMangas = $state<Favorite[]>([]);
  mangasBySourceNSourceId = $derived(
    Object.fromEntries(this.rawMangas.map((m) => [m.source + m.sourceId, m])),
  );

  async refresh() {
    this.refreshMangas();
    // this.refreshSources();
  }

  async refreshMangas() {
    this.rawMangas = await db.query.favorites.findMany();
  }

  async refreshSources() {
    // this.rawSources = await db.select().from(sources).all();
  }

  async addManga(
    manga: NewFavorite,
    options: {
      refresh?: boolean;
      fetchManga?: boolean;
      fetchChapters?: boolean;
    } = {
        refresh: true,
        fetchManga: false,
        fetchChapters: false,
      },
  ) {
    const [mangaNew] = await db.insert(favorites).values(manga).returning();
    if (options.refresh) {
      this.refresh();
    }
    return mangaNew;
  }

  async addSource(
    // mangaFetch: MangaFetch,
    // suwaSource: Source,
    _options: {
      mangaId?: number;
      refresh: boolean;
    } = { refresh: true },
  ) { }

  async deleteManga(
    manga: Favorite,
    options: {
      refresh?: boolean;
    } = { refresh: true },
  ) {
    console.log(manga);
    await db.delete(favorites).where(eq(favorites.id, manga.id));
    if (options.refresh) {
      this.refresh();
    }
  }

  async deleteSource(_source: string) {
    /* await db.delete(sources).where(eq(sources.id, source.id));
    const mangaSources = await db.select().from(sources);
    .where(eq(sources.mangaId, source.mangaId));
    if (mangaSources.length === 0) {
      // await db.delete(mangas).where(eq(mangas.id, source.mangaId));
    } */
    this.refresh();
  }

  constructor() {
    this.refresh();
  }
}

export const dbHelper = new DBHelper();

class TimeH {
  date = $state(new Date());
  hours = $derived(this.date.getHours());
  minutes = $derived(this.date.getMinutes());
  seconds = $derived(this.date.getSeconds());
  // milliseconds = $derived(this.date.getMilliseconds());
  constructor() {
    setInterval(() => {
      this.date = new Date();
    }, 1000);
  }
}

export const timeH = new TimeH();

export const mangaOpen = new OpenedObject<Favorite | NewFavorite | undefined>({
  value: undefined,
});
