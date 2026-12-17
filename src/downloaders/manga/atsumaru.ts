import { fetch } from "@tauri-apps/plugin-http";
import type { MangaDl } from "@/interfaces";
import { getSlug } from "@/utils";
import type { NewChapter } from "@/types/chapter";
import type { NewManga } from "@/types/favorite";
import type { MangaStatus } from "@/types/status";

interface SearchDocument {
  id: string;
  title: string;
  englishTitle?: string;
  posterMedium?: string;
  poster?: string;
  synopsis?: string;
  status?: string;
  authors?: (string | { name: string })[];
}

interface SearchResponse {
  found: number;
  hits: { document: SearchDocument }[];
}

interface MangaPageDto {
  id: string;
  title: string;
  poster?: { largeImage?: string };
  authors?: { name: string; type?: string | null }[];
  synopsis?: string | null;
  genres?: { name: string }[];
  tags?: { name: string }[];
  released?: number | null;
  status?: string | null;
  type?: string | null;
  views?: string | null;
  otherNames?: string[];
  avgRating?: number | null;
  scanlators?: { id: string; name: string; score: number }[];
  anilistId?: string | null;
  malId?: string | null;
  mangaUpdatesId?: string | null;
  mangaBakaId?: string | null;
  kitsuId?: string | null;
  annId?: string | null;
  apId?: string | null;
  kenmeiUrl?: string | null;
  relations?: {
    type: string;
    manga: { id: string; title: string; medium?: string | null };
  }[];
}

interface MangaPageResponse {
  mangaPage: MangaPageDto;
}

interface ChapterDto {
  id: string;
  number: number;
  title?: string;
  scanlationMangaId?: string | null;
  createdAt?: number | string | null;
}

interface AllChaptersResponse {
  chapters: ChapterDto[];
}

interface ReadChapterResponse {
  readChapter: { pages: { image: string }[] };
}

const SOURCE = "Atsumaru";
const BROWSE_LIMIT = 40;
const CHAPTER_ID_SEPARATOR = "<0>";
const PROMO_PREFIX = "/static/promo/";
const LANGUAGE = "en";

function toStatus(status: string | null | undefined): MangaStatus {
  switch (status?.trim().toLowerCase()) {
    case "ongoing":
      return "ongoing";
    case "completed":
      return "completed";
    case "hiatus":
      return "hiatus";
    case "canceled":
    case "cancelled":
      return "cancelled";
    default:
      return "unknown";
  }
}

function parseDate(value: number | string | null | undefined): Date {
  if (value == null || value === "") return new Date(0);
  const numeric = Number(value);
  const date = new Date(Number.isNaN(numeric) ? value : numeric);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function isPromo(pages: { image: string }[]): boolean {
  return pages.length === 1 && pages[0].image.startsWith(PROMO_PREFIX);
}

export class AtsumaruDl implements MangaDl {
  baseUrl = "https://atsu.moe";
  isMultiLanguage = false;
  headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:143.0) Gecko/20100101 Firefox/143.0",
    Accept: "*/*",
    "Accept-Language": "en-US,en;q=0.5",
    Referer: "https://atsu.moe",
    "Sec-GPC": "1",
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "same-origin",
    Connection: "keep-alive",
    Priority: "u=4",
    Pragma: "no-cache",
    "Cache-Control": "no-cache",
    TE: "trailers",
  };

  private async getJson<T>(
    path: string,
    params: Record<string, string>,
    errorMessage: string,
  ): Promise<T> {
    const url = new URL(path, this.baseUrl);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

    const response = await fetch(url.toString(), { headers: this.headers });
    if (response.status !== 200) {
      throw new Error(`${errorMessage} (${response.status})`);
    }
    return (await response.json()) as T;
  }

  private cdn(path: string | null | undefined): string {
    if (!path) return "";
    try {
      const host = new URL(this.baseUrl).host;
      return new URL(path, `https://cdn.${host}/static/`).toString();
    } catch {
      return "";
    }
  }

  private buildDescription(page: MangaPageDto): string {
    const year =
      page.released && page.released > 0
        ? new Date(page.released).getUTCFullYear()
        : null;

    const meta = [
      page.avgRating && page.avgRating > 0
        ? `Rating: ${page.avgRating.toFixed(1)}`
        : "",
      year ? `Year: ${year}` : "",
      page.views ? `Views: ${page.views}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const linkSources: [string, string | null | undefined][] = [
      [
        "AniList",
        page.anilistId && `https://anilist.co/manga/${page.anilistId}`,
      ],
      [
        "MyAnimeList",
        page.malId && `https://myanimelist.net/manga/${page.malId}`,
      ],
      [
        "MangaUpdates",
        page.mangaUpdatesId &&
        `https://www.mangaupdates.com/series/${page.mangaUpdatesId}`,
      ],
      [
        "MangaBaka",
        page.mangaBakaId && `https://mangabaka.org/${page.mangaBakaId}`,
      ],
      ["Kitsu", page.kitsuId && `https://kitsu.app/manga/${page.kitsuId}`],
      [
        "AnimeNewsNetwork",
        page.annId &&
        `https://www.animenewsnetwork.com/encyclopedia/manga.php?id=${page.annId}`,
      ],
      [
        "AnimePlanet",
        page.apId && `https://www.anime-planet.com/manga/${page.apId}`,
      ],
      ["Kenmei", page.kenmeiUrl],
    ];

    const links = linkSources
      .filter(([, url]) => !!url)
      .map(([name, url]) => `- [${name}](${url})`);

    const related = (page.relations ?? [])
      .filter((r) => r.manga.medium !== "Novel")
      .map((r) => {
        const relation = r.type.replace(/([a-z])([A-Z])/g, "$1 $2");
        return `- ${relation}: [${r.manga.title}](${this.baseUrl}/manga/${r.manga.id})`;
      });

    return [
      page.synopsis?.trim() ?? "",
      meta,
      links.length ? `Links:\n${links.join("\n")}` : "",
      related.length ? `Related:\n${related.join("\n")}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  private toFavorite(page: MangaPageDto): NewManga {
    const cover = this.cdn(page.poster?.largeImage);
    const authors = page.authors ?? [];

    const genre = [
      ...(page.type ? [page.type === "Manwha" ? "Manhwa" : page.type] : []),
      ...(page.genres ?? []).map((g) => g.name),
      ...(page.tags ?? []).map((t) => t.name),
    ];

    return {
      title: page.title,
      originalTitle: page.title,
      sourceId: page.id,
      slug: getSlug(page.title),
      realUrl: `${this.baseUrl}/manga/${page.id}`,
      currentCover: cover,
      originalCover: cover,
      covers: cover ? [cover] : [],
      source: SOURCE,
      status: toStatus(page.status),
      alternativeTitles: [
        ...new Set(
          (page.otherNames ?? []).filter((n) => n && n !== page.title),
        ),
      ],
      genre: [...new Set(genre)],
      author: authors
        .filter((a) => a.type !== "Artist")
        .map((a) => a.name)
        .join(", "),
      artist: authors
        .filter((a) => a.type === "Artist")
        .map((a) => a.name)
        .join(", "),
      description: this.buildDescription(page),
    };
  }

  async getMangaById(id: string): Promise<NewManga> {
    const { mangaPage } = await this.getJson<MangaPageResponse>(
      "/api/manga/page",
      { id },
      `Failed to get manga ${id}`,
    );

    return {
      ...this.toFavorite(mangaPage),
      lastFetched: new Date(),
      language: LANGUAGE,
      languageOptions: [LANGUAGE],
    };
  }

  async getMangaByUrl(url: string): Promise<NewManga | null> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return null;
    }

    if (parsed.host !== new URL(this.baseUrl).host) return null;

    const [kind, id] = parsed.pathname.split("/").filter(Boolean);
    if (!id || (kind !== "manga" && kind !== "read")) return null;

    return this.getMangaById(id);
  }

  async search(query: string, page: number = 1, nsfw: boolean = false) {
    const text = query.trim();

    const filters = ["medium:!=[`Novel`]", "hidden:!=true"];
    if (!nsfw) filters.push("isAdult:=false");
    if (!text) filters.push("views:>0");

    const params: Record<string, string> = {
      q: text || "*",
      query_by: "title,englishTitle,otherNames,authors,acronyms",
      query_by_weights: "4,3,2,2,1",
      num_typos: "4,3,2,1,0",
      prefix: "true,true,true,true,false",
      include_fields:
        "id,title,englishTitle,posterMedium,poster,authors,synopsis,status",
      filter_by: filters.join(" && "),
      page: String(page),
      per_page: String(BROWSE_LIMIT),
    };

    if (text) {
      params.infix = "off,off,fallback,off,off";
    } else {
      params.sort_by = "views:desc";
    }

    const data = await this.getJson<SearchResponse>(
      "/collections/manga/documents/search",
      params,
      "Failed to search",
    );

    const mangas = data.hits.map(({ document: doc }): NewManga => {
      const cover = this.cdn(
        doc.posterMedium?.replace("-medium.", "-large.") ?? doc.poster,
      );
      const authors = (doc.authors ?? []).map((a) =>
        typeof a === "string" ? a : a.name,
      );

      return {
        title: doc.title,
        originalTitle: doc.title,
        sourceId: doc.id,
        slug: getSlug(doc.title),
        realUrl: `${this.baseUrl}/manga/${doc.id}`,
        currentCover: cover,
        originalCover: cover,
        covers: cover ? [cover] : [],
        source: SOURCE,
        status: toStatus(doc.status),
        alternativeTitles:
          doc.englishTitle && doc.englishTitle !== doc.title
            ? [doc.englishTitle]
            : [],
        author: authors.join(", "),
        description: doc.synopsis ?? "",
        language: LANGUAGE,
        languageOptions: [LANGUAGE],
      };
    });

    return {
      mangas,
      hasNextPage: page * BROWSE_LIMIT < data.found,
    };
  }

  async getChapters(mangaId: string): Promise<NewChapter[]> {
    const [{ chapters }, { mangaPage }] = await Promise.all([
      this.getJson<AllChaptersResponse>(
        "/api/manga/allChapters",
        { mangaId },
        `Failed to get chapters ${mangaId}`,
      ),
      this.getJson<MangaPageResponse>(
        "/api/manga/page",
        { id: mangaId },
        `Failed to get manga ${mangaId}`,
      ),
    ]);

    const scanlators = new Map(
      (mangaPage.scanlators ?? []).map((s) => [s.id, s.name]),
    );

    return [...chapters]
      .sort(
        (a, b) =>
          a.number - b.number ||
          parseDate(a.createdAt).getTime() - parseDate(b.createdAt).getTime(),
      )
      .map((c, i): NewChapter => ({
        source: SOURCE,
        sourceId: mangaId,
        chapterId: `${mangaId}${CHAPTER_ID_SEPARATOR}${c.id}`,
        chapterTitle: c.title?.trim() || `Chapter ${c.number}`,
        chapterNumber: String(c.number),
        language: LANGUAGE,
        scanlator: c.scanlationMangaId
          ? scanlators.get(c.scanlationMangaId)
          : undefined,
        realUrl: `${this.baseUrl}/read/${mangaId}/${c.id}`,
        sourceOrder: i,
        uploadDate: parseDate(c.createdAt),
      }));
  }

  async getChapterImages(chapterId: string): Promise<string[]> {
    const [mangaId, id] = chapterId.split(CHAPTER_ID_SEPARATOR);

    const fetchPages = async () =>
      (
        await this.getJson<ReadChapterResponse>(
          "/api/read/chapter",
          { mangaId, chapterId: id },
          `Failed to get images for ${chapterId}`,
        )
      ).readChapter.pages;

    let pages = await fetchPages();

    if (isPromo(pages)) {
      await fetch(`${this.baseUrl}/api/android/download`, {
        method: "HEAD",
        headers: this.headers,
      }).catch(() => { });

      pages = await fetchPages();
      if (isPromo(pages)) {
        throw new Error("Chapter limit reached, try again later");
      }
    }

    return pages.map((p) => this.cdn(p.image)).filter(Boolean);
  }
}
