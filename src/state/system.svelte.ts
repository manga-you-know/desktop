import type { Chapter, Favorite, Readed } from "@/types";
import { OpenedObject, ValueState } from "./classes.svelte";
import { chapters, db, mangas, readed } from "@/lib/db";
import type { Manga, NewManga } from "@/types/favorite";
import { eq, inArray, sql } from "drizzle-orm";

/* export const openedMangas = new ValueState<Record<string, Favorite>>({
  value: {},
}); */

class DBHelper {
  rawMangas = $state<Manga[]>([]);
  libraryMangas = $state<Manga[]>([]);
  mangasBySourceNSourceId = $derived(
    Object.fromEntries(this.rawMangas.map((m) => [m.source + m.sourceId, m])),
  );

  async refresh() {
    this.refreshMangas();
    // this.refreshSources();
  }

  async checkReadeds(chaps: Chapter[]): Promise<Chapter[]> {
    const readeds = await db.select().from(readed).all();
    if (readeds.length === 0) {
      return chaps;
    }
    const readedsBySourceNChapter: Record<string, Readed> = Object.fromEntries(
      readeds.map((r) => [r.source + r.chapterId, r]),
    );
    const readedsIdToDelete: number[] = [];
    const chaptersIdToMarkRead = chaps
      .filter((c) => {
        if (!!readedsBySourceNChapter[c.source + c.chapterId]) {
          readedsIdToDelete.push(
            readedsBySourceNChapter[c.source + c.chapterId].id,
          );
          return true;
        }
        return false;
      })
      .map((c) => c.id);
    db.delete(readed).where(inArray(readed.id, readedsIdToDelete));
    await db
      .update(chapters)
      .set({ isRead: true })
      .where(inArray(chapters.id, chaptersIdToMarkRead));
    return chaps.map((c) => {
      if (chaptersIdToMarkRead.includes(c.id)) {
        return {
          ...c,
          isRead: true,
        };
      } else {
        return c;
      }
    });
  }

  async refreshMangas() {
    this.rawMangas = await db.query.mangas.findMany();
  }

  async refreshSources() {
    // this.rawSources = await db.select().from(sources).all();
  }

  async updateManga(manga: Manga): Promise<Manga> {
    const { id, createdAt, ...rest } = manga;
    const [updated] = await db
      .update(mangas)
      .set({ ...rest, updatedAt: sql`(unixepoch())` })
      .where(eq(mangas.id, id))
      .returning();
    return updated;
  }

  async getManga(mangaId: number): Promise<Manga> {
    const [data] = await db
      .select()
      .from(mangas)
      .where(eq(mangas.id, mangaId))
      .limit(1);
    return data;
  }

  async addToLibrary(
    manga: Manga,
    options: {
      refresh?: boolean;
      fetchManga?: boolean;
      fetchChapters?: boolean;
    } = {
        refresh: false,
        fetchManga: false,
        fetchChapters: false,
      },
  ) {
    const [uManga] = await db
      .update(mangas)
      .set({ inLibrary: true, inLibraryAt: sql`(unixepoch())` })
      .where(eq(mangas.id, manga.id))
      .returning();
    if (options.refresh) {
      this.refresh();
    }
    return uManga;
  }

  async addSource(
    // mangaFetch: MangaFetch,
    // suwaSource: Source,
    _options: {
      mangaId?: number;
      refresh: boolean;
    } = { refresh: true },
  ) { }

  async removeFromLibrary(
    manga: Manga,
    options: {
      refresh?: boolean;
    } = { refresh: false },
  ): Promise<Manga> {
    const [uManga] = await db
      .update(mangas)
      .set({
        inLibrary: false,
        inLibraryAt: null,
      })
      .where(eq(mangas.id, manga.id))
      .returning();
    if (options.refresh) {
      this.refresh();
    }
    return uManga;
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

type MangaTab = "read" | "edit" | "images";

class MangaOpen {
  #active: boolean = $state(false);
  #manga: Manga | undefined = $state(undefined);
  #tab: MangaTab = $state("read");
  onActiveChange: (_: boolean) => void = (_) => { };
  onMangaChange: (_: Manga | undefined) => void = (_) => { };
  onTabChange: (_: MangaTab) => void = (_) => { };

  get active() {
    return this.#active;
  }

  set active(val: boolean) {
    this.#active = val;
    this.onActiveChange(val);
  }

  get manga() {
    return this.#manga;
  }

  set manga(m: Manga | undefined) {
    this.#manga = m;
    this.onMangaChange(m);
  }

  get tab() {
    return this.#tab;
  }

  set tab(t: MangaTab) {
    this.#tab = t;
    this.onTabChange(t);
  }

  open(manga: Manga, tab: MangaTab = "read") {
    this.manga = manga;
    this.tab = tab;
    this.active = true;
  }

  close() {
    this.#active = false;
  }

  silentlySetManga(manga: Manga) {
    this.#manga = manga;
  }
}

export const mangaOpen = new MangaOpen();

export const openedManga = new OpenedObject<Manga | NewManga | undefined>({
  value: undefined,
});
