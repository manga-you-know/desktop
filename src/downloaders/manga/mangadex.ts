import { fetch } from "@tauri-apps/plugin-http";
import type { MangaDl } from "@/interfaces";
import type { Language } from "@/types";
import { LANGUAGE_LABELS } from "@/constants";
import type { NewChapter } from "@/types/chapter";
import type { NewManga } from "@/types/favorite";
import type { MangaStatus } from "@/types/status";

type LocalizedString = Record<string, string>;

interface RelationshipDto {
  id: string;
  type: string;
  attributes?: {
    fileName?: string;
    name?: string;
    username?: string;
  };
}

interface TagDto {
  attributes?: {
    name?: LocalizedString;
    group?: string;
  };
}

interface MangaAttributes {
  title: LocalizedString;
  altTitles?: LocalizedString[];
  description?: LocalizedString;
  status?: string;
  originalLanguage?: string;
  contentRating?: string;
  publicationDemographic?: string | null;
  lastVolume?: string | null;
  lastChapter?: string | null;
  availableTranslatedLanguages?: (string | null)[];
  tags?: TagDto[];
}

interface MangaDto {
  id: string;
  attributes: MangaAttributes;
  relationships?: RelationshipDto[];
}

interface MangaListResponse {
  data: MangaDto[];
  total: number;
}

interface MangaResponse {
  data: MangaDto;
}

interface ChapterDto {
  id: string;
  attributes: {
    volume?: string | null;
    chapter?: string | null;
    title?: string | null;
    translatedLanguage?: string;
    publishAt?: string;
    pages?: number;
  };
  relationships?: RelationshipDto[];
}

interface ChapterListResponse {
  data: ChapterDto[];
  total: number;
}

interface AtHomeResponse {
  baseUrl: string;
  chapter: {
    hash: string;
    data: string[];
  };
}

const SOURCE = "MangaDex";
const COVER_URL = "https://uploads.mangadex.org/covers";
const MANGA_LIMIT = 20;
const MAX_RESULT_WINDOW = 10000;
const LEGACY_NO_GROUP_ID = "00e03853-1b96-4f41-9542-c71b8692033b";
const SAFE_RATINGS = ["safe", "suggestive"];
const ALL_RATINGS = [...SAFE_RATINGS, "erotica", "pornographic"];
const TAG_GROUP_ORDER = ["content", "format", "genre", "theme"];

function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function cleanDescription(text: string): string {
  return decodeEntities(text)
    .split("\n---")[0]
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*+\s*([^*]*)\s*\*+/g, "$1")
    .replace(/_+\s*([^_]*)\s*_+/g, "$1")
    .trim();
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function languageName(code: string): string {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function toStatus(status: string | undefined): MangaStatus {
  switch (status) {
    case "ongoing":
      return "ongoing";
    case "completed":
      return "completed";
    case "hiatus":
      return "hiatus";
    case "cancelled":
      return "cancelled";
    default:
      return "unknown";
  }
}

function parseDate(value: string | undefined): Date {
  if (!value) return new Date(0);
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

function pickTitle(attr: MangaAttributes): string {
  return (
    attr.title.en ??
    Object.values(attr.title)[0] ??
    attr.altTitles?.find((t) => t.en)?.en ??
    ""
  );
}

function relationNames(
  relationships: RelationshipDto[] | undefined,
  type: string,
  field: "name" | "username" = "name",
): string[] {
  const names = (relationships ?? [])
    .filter((r) => r.type === type && r.id !== LEGACY_NO_GROUP_ID)
    .map((r) => r.attributes?.[field])
    .filter((n): n is string => !!n);
  return [...new Set(names)];
}

function toGenres(attr: MangaAttributes): string[] {
  const byGroup = new Map<string, string[]>();
  for (const tag of attr.tags ?? []) {
    const name = tag.attributes?.name?.en;
    if (!name) continue;
    const group = tag.attributes?.group ?? "genre";
    byGroup.set(group, [...(byGroup.get(group) ?? []), name]);
  }

  const tags = TAG_GROUP_ORDER.flatMap((group) =>
    (byGroup.get(group) ?? []).sort((a, b) => a.localeCompare(b)),
  );

  const extras = [
    attr.publicationDemographic && capitalize(attr.publicationDemographic),
    attr.contentRating &&
    attr.contentRating !== "safe" &&
    `Content rating: ${capitalize(attr.contentRating)}`,
    attr.originalLanguage && languageName(attr.originalLanguage),
  ].filter((v): v is string => !!v);

  return [...tags, ...extras];
}

function toDescription(attr: MangaAttributes): string {
  const raw = attr.description?.en;
  const finalChapter = [
    attr.lastVolume && `Vol.${attr.lastVolume}`,
    attr.lastChapter && `Ch.${attr.lastChapter}`,
  ]
    .filter(Boolean)
    .join(" ");

  return [
    raw ? cleanDescription(raw) : "",
    finalChapter && `Final chapter:\n${finalChapter}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export class MangaDexDl implements MangaDl {
  baseUrl = "https://mangadex.org";
  apiUrl = "https://api.mangadex.org";
  isMultiLanguage = true;

  private async api<T>(path: string, params?: URLSearchParams): Promise<T> {
    const query = params?.toString();
    const url = `${this.apiUrl}/${path}${query ? `?${query}` : ""}`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Request failed (${response.status}): ${path}`);
    }

    return (await response.json()) as T;
  }

  private toFavorite(manga: MangaDto, preferred?: string): NewManga {
    const attr = manga.attributes;
    const title = decodeEntities(pickTitle(attr));

    const fileName = manga.relationships?.find((r) => r.type === "cover_art")
      ?.attributes?.fileName;
    const cover = fileName ? `${COVER_URL}/${manga.id}/${fileName}` : "";

    const alternativeTitles = [
      ...new Set(
        (attr.altTitles ?? [])
          .flatMap((t) => Object.values(t))
          .map(decodeEntities)
          .filter((t) => t && t !== title),
      ),
    ];

    const languageOptions = (attr.availableTranslatedLanguages ?? []).filter(
      (l): l is string => !!l,
    );
    const language =
      preferred && languageOptions.includes(preferred)
        ? preferred
        : languageOptions.includes("en")
          ? "en"
          : (languageOptions[0] ?? null);

    return {
      title: title,
      originalTitle: title,
      sourceId: manga.id,
      slug: encodeURIComponent(title),
      realUrl: `${this.baseUrl}/title/${manga.id}`,
      currentCover: cover,
      originalCover: cover,
      covers: cover ? [cover] : [],
      source: SOURCE,
      status: toStatus(attr.status),
      alternativeTitles,
      genre: toGenres(attr),
      author: relationNames(manga.relationships, "author").join(", "),
      artist: relationNames(manga.relationships, "artist").join(", "),
      description: toDescription(attr),
      language,
      languageOptions,
    };
  }

  private toChapter(
    chapter: ChapterDto,
    mangaId: string,
    language: string,
    sourceOrder: number,
  ): NewChapter {
    const attr = chapter.attributes;

    const parts: string[] = [];
    if (attr.volume) parts.push(`Vol.${attr.volume}`);
    if (attr.chapter) parts.push(`Ch.${attr.chapter}`);
    if (attr.title) {
      if (parts.length) parts.push("-");
      parts.push(attr.title);
    }

    const groups = relationNames(chapter.relationships, "scanlation_group");
    const users = relationNames(chapter.relationships, "user", "username");
    const scanlator = groups.length
      ? groups.join(" & ")
      : users.length
        ? `Uploaded by ${users.join(" & ")}`
        : "No Group";

    return {
      source: SOURCE,
      sourceId: mangaId,
      chapterId: chapter.id,
      chapterTitle: decodeEntities(parts.join(" ") || "Oneshot"),
      chapterNumber: attr.chapter ?? "0",
      language: attr.translatedLanguage ?? language,
      scanlator,
      realUrl: `${this.baseUrl}/chapter/${chapter.id}`,
      sourceOrder,
      uploadDate: parseDate(attr.publishAt),
      pageCount: attr.pages,
    };
  }

  async getMangaById(id: string, language?: string): Promise<NewManga> {
    const params = new URLSearchParams();
    for (const include of ["cover_art", "author", "artist"]) {
      params.append("includes[]", include);
    }

    const { data } = await this.api<MangaResponse>(`manga/${id}`, params);

    return { ...this.toFavorite(data, language), lastFetched: new Date() };
  }

  async search(query: string, page: number = 1, nsfw: boolean = false) {
    const offset = (page - 1) * MANGA_LIMIT;
    const params = new URLSearchParams({
      limit: String(MANGA_LIMIT),
      offset: String(offset),
    });

    for (const include of ["cover_art", "author", "artist"]) {
      params.append("includes[]", include);
    }
    for (const rating of nsfw ? ALL_RATINGS : SAFE_RATINGS) {
      params.append("contentRating[]", rating);
    }

    const title = query.replace(/\s+/g, " ").trim();
    if (title) {
      params.set("title", title);
      params.set("order[relevance]", "desc");
    } else {
      params.set("order[followedCount]", "desc");
    }

    const { data, total } = await this.api<MangaListResponse>("manga", params);
    const nextOffset = page * MANGA_LIMIT;

    return {
      mangas: data.map((m) => this.toFavorite(m)),
      hasNextPage:
        nextOffset < total && nextOffset + MANGA_LIMIT <= MAX_RESULT_WINDOW,
    };
  }

  async getMangaLanguages(favoriteId: string): Promise<Language[]> {
    const { data } = await this.api<MangaResponse>(`manga/${favoriteId}`);

    return (data.attributes.availableTranslatedLanguages ?? [])
      .filter((id): id is string => !!id)
      .map((id) => ({ id, label: LANGUAGE_LABELS[id] ?? id }));
  }

  async getChapters(
    mangaId: string,
    language = "en",
    limit = 500,
  ): Promise<NewChapter[]> {
    const collected: ChapterDto[] = [];
    let offset = 0;

    while (true) {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
        "order[volume]": "desc",
        "order[chapter]": "desc",
        includeFuturePublishAt: "0",
        includeExternalUrl: "0",
        includeEmptyPages: "0",
      });
      params.append("translatedLanguage[]", language);
      for (const rating of ALL_RATINGS) {
        params.append("contentRating[]", rating);
      }
      for (const include of ["scanlation_group", "user"]) {
        params.append("includes[]", include);
      }

      const { data, total } = await this.api<ChapterListResponse>(
        `manga/${mangaId}/feed`,
        params,
      );

      collected.push(...data);
      offset += limit;

      if (data.length === 0 || collected.length >= total) break;
    }

    return collected
      .reverse()
      .map((chapter, i) => this.toChapter(chapter, mangaId, language, i));
  }

  async getChapterImages(chapterId: string): Promise<string[]> {
    const data = await this.api<AtHomeResponse>(
      `at-home/server/${chapterId}`,
      new URLSearchParams({ forcePort443: "false" }),
    );

    return data.chapter.data.map(
      (img) => `${data.baseUrl}/data/${data.chapter.hash}/${img}`,
    );
  }
}
