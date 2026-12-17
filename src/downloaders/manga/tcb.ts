import { fetch } from "@tauri-apps/plugin-http";
import * as cheerio from "cheerio";
import type { MangaDl } from "@/interfaces";
import type { NewChapter } from "@/types/chapter";
import type { NewManga } from "@/types/favorite";

const SOURCE = "TCB";
const SCANLATOR = "TCB Scans";
const CACHE_TTL_MS = 10 * 60 * 1000;
const CHAPTER_NUMBER_REGEX = /\d+(?:\.\d+)?$/;
const LANGUAGE = "en";

export class TCBScansDl implements MangaDl {
  baseUrl = "https://tcbonepiecechapters.com/";
  isMultiLanguage = false;
  headers = {
    accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    "accept-language": "en-US,en;q=0.9",
    "cache-control": "max-age=0",
    dnt: "1",
    priority: "u=0, i",
    referer: "https://tcbonepiecechapters.com/",
    "sec-ch-ua": '"Chromium";v="125", "Not.A/Brand";v="24"',
    "sec-ch-ua-arch": '"x86"',
    "sec-ch-ua-bitness": '"64"',
    "sec-ch-ua-full-version": '"125.0.6422.112"',
    "sec-ch-ua-full-version-list":
      '"Chromium";v="125.0.6422.112", "Not.A/Brand";v="24.0.0.0"',
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-model": '""',
    "sec-ch-ua-platform": '"Windows"',
    "sec-ch-ua-platform-version": '"15.0.0"',
    "sec-fetch-dest": "document",
    "sec-fetch-mode": "navigate",
    "sec-fetch-site": "same-origin",
    "sec-fetch-user": "?1",
    "upgrade-insecure-requests": "1",
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  };

  private mangaCache: { at: number; promise: Promise<NewManga[]> } | null =
    null;

  private async getHtml(url: string, errorMessage: string) {
    const response = await fetch(url, { headers: this.headers });
    if (response.status !== 200) {
      throw new Error(`${errorMessage} ${response.status}`);
    }
    return cheerio.load(await response.text());
  }

  private abs(href: string | undefined): string {
    if (!href) return "";
    try {
      return new URL(href, this.baseUrl).toString();
    } catch {
      return "";
    }
  }

  private pathId(href: string, prefix: string): string {
    try {
      const path = new URL(href, this.baseUrl).pathname;
      return path.startsWith(prefix) ? path.slice(prefix.length) : "";
    } catch {
      return "";
    }
  }

  private toFavorite(sourceId: string, name: string, cover: string): NewManga {
    return {
      title: name,
      originalTitle: name,
      sourceId,
      slug: sourceId.split("/").filter(Boolean).pop() ?? sourceId,
      realUrl: this.abs(`/mangas/${sourceId}`),
      currentCover: cover,
      originalCover: cover,
      covers: cover ? [cover] : [],
      source: SOURCE,
      language: LANGUAGE,
      languageOptions: [LANGUAGE],
    };
  }

  async getMangaById(mangaId: string): Promise<NewManga> {
    const $ = await this.getHtml(
      `${this.baseUrl}mangas/${mangaId}`,
      `Failed to get manga info ${mangaId}`,
    );

    const details = $("div.order-1").first();
    const name = details.find("h1").first().text().trim();
    if (!name) throw new Error(`Manga not found ${mangaId}`);

    const cover = this.abs(details.find("img").first().attr("src"));

    return {
      ...this.toFavorite(mangaId, name, cover),
      description: details.find("p").first().text().trim(),
      status: "unknown",
      lastFetched: new Date(),
    };
  }

  private async fetchMangas(): Promise<NewManga[]> {
    const $ = await this.getHtml(
      `${this.baseUrl}projects`,
      "Failed to get mangas",
    );

    const mangas: NewManga[] = [];
    $("div.bg-card").each((_, el) => {
      const card = $(el);
      const link = card.find("a[href].text-white").first();
      const sourceId = this.pathId(link.attr("href") ?? "", "/mangas/");
      const name = link.text().trim();
      if (!sourceId || !name) return;

      mangas.push(
        this.toFavorite(
          sourceId,
          name,
          this.abs(card.find("img").first().attr("src")),
        ),
      );
    });
    return mangas;
  }

  getMangas(): Promise<NewManga[]> {
    const now = Date.now();
    if (this.mangaCache && now - this.mangaCache.at < CACHE_TTL_MS) {
      return this.mangaCache.promise;
    }

    const promise = this.fetchMangas();
    this.mangaCache = { at: now, promise };
    promise.catch(() => {
      if (this.mangaCache?.promise === promise) this.mangaCache = null;
    });
    return promise;
  }

  async search(query: string, _page: number = 1) {
    const all = await this.getMangas();
    const q = query.trim().toLowerCase();

    return {
      mangas: q ? all.filter((m) => m.title.toLowerCase().includes(q)) : all,
      hasNextPage: false,
    };
  }

  async getChapters(mangaId: string): Promise<NewChapter[]> {
    const $ = await this.getHtml(
      `${this.baseUrl}mangas/${mangaId}`,
      `Failed to get chapters ${mangaId}`,
    );

    const anchors = $("div.grid a[href]").toArray();
    const total = anchors.length;

    const chapters = anchors.flatMap((el, i): NewChapter[] => {
      const a = $(el);
      const href = this.abs(a.attr("href"));
      const chapterId = this.pathId(href, "/chapters/");
      if (!chapterId) return [];

      const title = a.find("div.font-bold:not(.flex)").first().text().trim();
      const description = a.find(".text-gray-500").first().text().trim();
      const number = title.match(CHAPTER_NUMBER_REGEX)?.[0];

      const base = number ? `Chapter ${number}` : title;

      return [
        {
          source: SOURCE,
          sourceId: mangaId,
          chapterId,
          chapterTitle: description ? `${base}: ${description}` : base,
          chapterNumber: number ?? "0",
          language: LANGUAGE,
          scanlator: SCANLATOR,
          realUrl: href,
          sourceOrder: total - 1 - i,
          uploadDate: new Date(0),
        },
      ];
    });

    return chapters.reverse();
  }

  async getChapterImages(chapterId: string): Promise<string[]> {
    const $ = await this.getHtml(
      `${this.baseUrl}chapters/${chapterId}`,
      `Failed to get chapter images ${chapterId}`,
    );

    const scoped = $("picture img, .image-container img");
    const images = scoped.length ? scoped : $("img.fixed-ratio-content");

    return images
      .toArray()
      .map((img) => this.abs($(img).attr("src")))
      .filter(Boolean);
  }
}
