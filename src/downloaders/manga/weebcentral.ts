import { fetch } from "@tauri-apps/plugin-http";
import * as cheerio from "cheerio";
import type { MangaDl } from "@/interfaces";
import type { NewChapter } from "@/types/chapter";
import type { NewManga } from "@/types/favorite";
import type { MangaStatus } from "@/types/status";

type Selection = ReturnType<cheerio.CheerioAPI>;

const SOURCE = "WeebCentral";
const FETCH_LIMIT = 32;
const EXCLUDED_SEARCH_CHARS = /[!#:(),-]/g;
const SEASON_REGEX = /(Season|S)\s*\d+/i;
const LANGUAGE = "en";

function toStatus(text: string | undefined): MangaStatus {
  switch (text?.trim().toLowerCase()) {
    case "ongoing":
      return "ongoing";
    case "complete":
      return "completed";
    case "hiatus":
      return "hiatus";
    case "canceled":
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

export class WeebCentralDl implements MangaDl {
  baseUrl = "https://weebcentral.com";
  isMultiLanguage = false;
  headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:135.0) Gecko/20100101 Firefox/135.0",
    Referer: "https://weebcentral.com",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.5",
    "Sec-GPC": "1",
    "Upgrade-Insecure-Requests": "1",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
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

  private sourceImg(el: Selection): string {
    const srcset = el.find("source").first().attr("srcset");
    if (srcset) return srcset.replace("small", "normal");
    return this.abs(el.find("img").first().attr("src"));
  }

  async getMangaById(mangaId: string): Promise<NewManga> {
    const $ = await this.getHtml(
      `${this.baseUrl}/series/${mangaId}`,
      `Failed to get manga info ${mangaId}`,
    );

    const texts = (sel: Selection): string[] =>
      sel
        .toArray()
        .map((e) => $(e).text().trim())
        .filter(Boolean);

    const href =
      $("link[rel=canonical]").attr("href") ??
      `${this.baseUrl}/series/${mangaId}`;
    const slug =
      href.split("/").filter(Boolean).pop()?.toLowerCase() ?? mangaId;

    const sections = $("section[x-data] > section");
    const info = sections.eq(0);
    const main = sections.eq(1);

    const title = main.find("h1").first().text().trim();

    const cover = this.sourceImg(info);

    const descriptionParts: string[] = [];

    const description = main
      .find("li:has(strong:contains(Description)) > p")
      .first()
      .text()
      .trim();
    if (description) {
      descriptionParts.push(description.replace("NOTE: ", "\n\nNOTE: "));
    }

    const related = main
      .find("li:has(strong:contains(Related Series)) li")
      .toArray()
      .map((li) => {
        const item = $(li);
        const link = item.find("a").first();
        const relation = item.find("span").first().text().trim();
        return `- [${link.text().trim()}](${this.abs(link.attr("href"))}) ${relation}`.trimEnd();
      });
    if (related.length) {
      descriptionParts.push(`Related series:\n${related.join("\n")}`);
    }

    const trackers = $("li:has(strong:contains(Track)) span[data-tip] > a")
      .toArray()
      .map((a) => {
        const name = $(a).parent().attr("data-tip") ?? "Tracker";
        return `- [${name}](${this.abs($(a).attr("href"))})`;
      });
    if (trackers.length) {
      descriptionParts.push(`Trackers:\n${trackers.join("\n")}`);
    }

    return {
      title,
      originalTitle: title,
      slug,
      realUrl: href,
      currentCover: cover,
      originalCover: cover,
      covers: cover ? [cover] : [],
      source: SOURCE,
      sourceId: mangaId,
      status: toStatus(
        info.find("ul > li:has(strong:contains(Status)) > a").first().text(),
      ),
      alternativeTitles: texts(
        main.find("li:has(strong:contains(Associated Name)) li"),
      ),
      genre: texts(
        info.find("ul > li:has(strong:contains(Tag), strong:contains(Type)) a"),
      ),
      author: texts(
        info.find("ul > li:has(strong:contains(Author)) > span > a"),
      ).join(", "),
      artist: "",
      description: descriptionParts.join("\n\n"),
      lastFetched: new Date(),
      language: LANGUAGE,
      languageOptions: [LANGUAGE],
    };
  }

  async search(query: string, page: number = 1, nsfw: boolean = false) {
    const params = new URLSearchParams({
      text: query.replace(EXCLUDED_SEARCH_CHARS, " ").trim(),
      sort: "Best Match",
      order: "Descending",
      official: "Any",
      anime: "Any",
      adult: nsfw ? "Any" : "False",
      limit: String(FETCH_LIMIT),
      offset: String((page - 1) * FETCH_LIMIT),
      display_mode: "Full Display",
    });

    const $ = await this.getHtml(
      `${this.baseUrl}/search/data?${params}`,
      "Failed to search",
    );

    const mangas: NewManga[] = [];
    $("article").each((_, el) => {
      const article = $(el);
      const link = article.find("section > a").first();
      const title = link
        .find("div:not([class]):last-child")
        .first()
        .text()
        .trim();
      const href = this.abs(link.attr("href"));
      if (!href) return;

      const segments = href.split("/").filter(Boolean);
      const slug = segments.at(-1)?.toLowerCase() ?? "";
      const cover = this.sourceImg(article);

      mangas.push({
        title,
        originalTitle: title,
        slug,
        realUrl: href,
        currentCover: cover,
        originalCover: cover,
        covers: cover ? [cover] : [],
        source: SOURCE,
        sourceId: segments.at(-2) ?? "",
        alternativeTitles: slug ? [slug.replace(/-/g, " ")] : [],
        author: article.find("a").eq(2).text().trim(),
        language: LANGUAGE,
        languageOptions: [LANGUAGE],
      });
    });

    return {
      mangas,
      hasNextPage: $("button").length > 0,
    };
  }

  async getChapters(mangaId: string): Promise<NewChapter[]> {
    const $ = await this.getHtml(
      `${this.baseUrl}/series/${mangaId}/full-chapter-list`,
      `Failed to get chapters ${mangaId}`,
    );

    const anchors = $("div[x-data] > a").toArray();
    const total = anchors.length;

    const chapters = anchors.map((el, i): NewChapter => {
      const a = $(el);
      const title = a.find("span.flex > span").first().text().trim();
      const href = this.abs(a.attr("href"));
      const datetime = a.find("time[datetime]").attr("datetime");
      const isOfficial = a
        .find("img")
        .toArray()
        .some((img) =>
          ($(img).attr("src") ?? "").toLowerCase().includes("official"),
        );

      const number = SEASON_REGEX.test(title)
        ? String(total - i)
        : (title.match(/\d+(?:\.\d+)?/g)?.at(-1) ?? "0");

      return {
        source: SOURCE,
        sourceId: mangaId,
        chapterId: href.split("/").filter(Boolean).pop() ?? "",
        chapterTitle: title,
        chapterNumber: number,
        language: LANGUAGE,
        scanlator: isOfficial ? "Official" : "Unknown",
        realUrl: href,
        sourceOrder: total - 1 - i,
        uploadDate: parseDate(datetime),
      };
    });

    return chapters.reverse();
  }

  async getChapterImages(chapterId: string): Promise<string[]> {
    const $ = await this.getHtml(
      `${this.baseUrl}/chapters/${chapterId}/images?is_prev=False&current_page=1&reading_style=long_strip`,
      `Failed to get chapter images ${chapterId}`,
    );

    const scoped = $("section[x-data~=scroll] > img");
    const images = scoped.length ? scoped : $("img");

    return images
      .toArray()
      .map((img) => this.abs($(img).attr("src")))
      .filter(Boolean);
  }
}
