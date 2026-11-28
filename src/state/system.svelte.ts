import type { Favorite } from "@/types";
import { OpenedObject, ValueState } from "./classes.svelte";

/* export const openedMangas = new ValueState<Record<string, Favorite>>({
  value: {},
}); */

export const mangaOpen = new OpenedObject<Favorite | undefined>({
  value: undefined,
});

class DBHelper {
  rawMangas = $state<Favorite[]>([]);
  libraryMangas = $state<Favorite[]>([]);
  mangasBySourceNSourceId = $derived(
    Object.fromEntries(this.rawMangas.map((m) => [m.source + m.source_id, m])),
  );

  async refresh() {
    this.refreshMangas();
    this.refreshSources();
  }

  async refreshMangas() {
    /* this.rawMangas = await db.query.mangas.findMany({
      with: {
        sourceLinks: {
          with: {
            source: true,
          },
        },
      },
    }); */
  }

  async refreshSources() {
    // this.rawSources = await db.select().from(sources).all();
  }

  async addSource(
    // mangaFetch: MangaFetch,
    // suwaSource: Source,
    options: {
      mangaId?: number;
      refresh: boolean;
    } = { refresh: true },
  ) {
    /* mangaFetch = await suwaManager.getMangaScreen(mangaFetch.id);
    if (!mangaFetch.initialized) {
      mangaFetch = await suwaManager.fetchManga(mangaFetch.id);
    }
    let mangaId = options?.mangaId;
    if (mangaId === undefined) {
      const [mangaF] = await db
        .insert(mangas)
        .values({
          title: mangaFetch.title,
          slugTitle: slugify(mangaFetch.title),
          currentCover: mangaFetch.thumbnailUrl ?? "",
          covers: mangaFetch.thumbnailUrl ? [mangaFetch.thumbnailUrl] : [],
          description: mangaFetch.description,
          author: mangaFetch.author,
          artist: mangaFetch.artist,
          genre: mangaFetch.genre,
          status: mangaFetch.status,
          sourceOrigin: `${suwaSource.id}::${mangaFetch.title}`,
        })
        .returning();
      mangaId = mangaF.id;
    }
    const source = await db
      .insert(sources)
      .values({
        title: mangaFetch.title,
        mangaSourceId: mangaId.toString(),
        sourceId: suwaSource.id,
        sourceName: suwaSource.displayName,
        extensionName: suwaSource.name,
        contentWarning: suwaSource.contentWarning,
        extensionId: suwaSource.extension.pkgName,
        description: mangaFetch.description,
        author: mangaFetch.author,
        artist: mangaFetch.artist,
        genre: mangaFetch.genre,
        language: suwaSource.lang,
        status: mangaFetch.status,
        coverUrl: mangaFetch.thumbnailUrl ?? "",
        coverUrlLastFetched: new Date(
          mangaFetch.thumbnailUrlLastFetched * 1000,
        ),
        iconUrl: suwaSource.iconUrl,
        realUrl: mangaFetch.realUrl ?? "",
      })
      .returning();

    await db.insert(mangasSources).values({
      mangaId: mangaId,
      sourceId: source[0].id,
    });
    if (!!options?.refresh) {
      await this.refresh();
    }
    const manga = await db.query.mangas.findFirst({
      with: {
        sourceLinks: {
          with: { source: true },
        },
      },
      where: eq(mangas.id, mangaId),
    });
    return manga; */
  }

  async deleteSource(source: string) {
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
