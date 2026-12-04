import { fetch } from "@tauri-apps/plugin-http";
import * as cheerio from "cheerio";
import type { MangaDl } from "@/interfaces";
import type { NewChapter } from "@/types/chapter";
import type { NewFavorite } from "@/types/favorite";
import type { MangaStatus } from "@/types/status";

const SOURCE = "MangaPill";
const CARD_SELECTOR = ".grid > div:not([class])";
const LANGUAGE = "en";

function toStatus(text: string): MangaStatus {
  const value = text.trim().toLowerCase();
  if (value.includes("publishing")) return "ongoing";
  if (value.includes("finished")) return "completed";
  if (value.includes("hiatus")) return "hiatus";
  if (value.includes("discontinued")) return "cancelled";
  return "unknown";
}

export class MangaPillDl implements MangaDl {
  baseUrl = "https://mangapill.com";
  isMultiLanguage = false;
  headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
    "Sec-GPC": "1",
    Referer: "https://mangapill.com/",
    "Upgrade-Insecure-Requests": "1",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "same-origin",
    "Sec-Fetch-User": "?1",
  };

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

  private mangaPath(href: string | undefined): string {
    if (!href) return "";
    try {
      return new URL(href, this.baseUrl).pathname
        .replace(/^\/manga\//, "")
        .replace(/\/$/, "");
    } catch {
      return "";
    }
  }

  private chapterPath(href: string | undefined): string {
    if (!href) return "";
    try {
      return new URL(href, this.baseUrl).pathname
        .replace(/^\/chapters\//, "")
        .replace(/\/$/, "");
    } catch {
      return "";
    }
  }

  private parseCards($: cheerio.CheerioAPI, selector: string): NewFavorite[] {
    const mangas: NewFavorite[] = [];

    $(selector).each((_, el) => {
      const card = $(el);
      const sourceId = this.mangaPath(
        card.find("a[href^='/manga/']").first().attr("href"),
      );
      const name = card.find("div.line-clamp-2").first().text().trim();
      if (!sourceId || !name) return;

      mangas.push(
        this.toFavorite(
          sourceId,
          name,
          this.abs(card.find("img").first().attr("data-src")),
        ),
      );
    });

    return mangas;
  }

  private toFavorite(
    sourceId: string,
    name: string,
    cover: string,
  ): NewFavorite {
    return {
      id: 0,
      sourceId,
      name,
      folderName: sourceId.split("/").filter(Boolean).pop() ?? sourceId,
      link: `${this.baseUrl}/manga/${sourceId}`,
      currentCover: cover,
      covers: cover ? [cover] : [],
      source: SOURCE,
      language: LANGUAGE,
      languageOptions: [LANGUAGE],
    };
  }

  async getMangaById(mangaId: string): Promise<NewFavorite> {
    const $ = await this.getHtml(
      `${this.baseUrl}/manga/${mangaId}`,
      `Failed to get manga info ${mangaId}`,
    );

    const cover = this.abs(
      $("div.container > div:first-child > div:first-child > img")
        .first()
        .attr("data-src"),
    );

    const name =
      $("h1").first().text().trim() ||
      $("div.container > div:first-child > div:first-child > img")
        .first()
        .attr("alt")
        ?.trim() ||
      "";
    if (!name) throw new Error(`Manga not found ${mangaId}`);

    const genres = $("a[href*=genre]")
      .toArray()
      .map((a) => $(a).text().trim())
      .filter(Boolean);

    const statusText = $(
      "div.container > div:first-child > div:last-child > div:nth-child(3) > div:nth-child(2) > div",
    ).text();

    const description = $(
      "div.container > div:first-child > div:last-child > div:nth-child(2) > p",
    )
      .text()
      .trim();

    return {
      ...this.toFavorite(mangaId, name, cover),
      description,
      status: toStatus(statusText),
      genre: [...new Set(genres)],
      author: "",
      artist: "",
      lastFetched: new Date(),
    };
  }

  async search(query: string, page: number = 1) {
    const text = query.trim();

    if (!text) {
      if (page > 1) return { mangas: [], hasNextPage: false };

      const $ = await this.getHtml(
        `${this.baseUrl}/`,
        "Failed to get trending",
      );
      return {
        mangas: this.parseCards(
          $,
          "div:has(h4:contains(Trending)) > .grid > div:not([class])",
        ),
        hasNextPage: false,
      };
    }

    const params = new URLSearchParams({ page: String(page), q: text });

    const $ = await this.getHtml(
      `${this.baseUrl}/search?${params}`,
      "Failed to search",
    );

    return {
      mangas: this.parseCards($, CARD_SELECTOR),
      hasNextPage: $("a.btn.btn-sm").length > 0,
    };
  }

  async getChapters(mangaId: string): Promise<NewChapter[]> {
    const $ = await this.getHtml(
      `${this.baseUrl}/manga/${mangaId}`,
      `Failed to get chapters ${mangaId}`,
    );

    const anchors = $("#chapters > div > a").toArray();
    const total = anchors.length;

    const chapters = anchors.flatMap((el, i): NewChapter[] => {
      const a = $(el);
      const href = this.abs(a.attr("href"));
      const chapterId = this.chapterPath(href);
      if (!chapterId) return [];

      const title = a.text().trim();
      const number =
        title.match(/chapter\s+(\d+(?:\.\d+)?)/i)?.[1] ??
        title.match(/\d+(?:\.\d+)?/)?.[0] ??
        "0";

      return [
        {
          source: SOURCE,
          sourceId: mangaId,
          chapterId,
          chapterTitle: title,
          chapterNumber: number,
          language: LANGUAGE,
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
      `${this.baseUrl}/chapters/${chapterId}`,
      `Failed to get chapter images ${chapterId}`,
    );

    const scoped = $("picture img");
    const images = scoped.length ? scoped : $("chapter-page img");

    return images
      .toArray()
      .map((img) => this.abs($(img).attr("data-src")))
      .filter(Boolean);
  }

  getImageHeaders(): Record<string, string> {
    return { referer: `${this.baseUrl}/` };
  }
}
