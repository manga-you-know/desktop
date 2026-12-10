import type { Language } from "@/types";
import type { NewChapter } from "@/types/chapter";
import type { NewManga } from "@/types/favorite";

export interface MangaDl {
  baseUrl: string;
  isMultiLanguage: boolean;
  search(
    query: string,
    page: number,
    nsfw: boolean,
  ): Promise<{
    mangas: NewManga[];
    hasNextPage: boolean;
  }>;
  getMangaById(id: string): Promise<NewManga>;
  getMangaLanguages?(mangaID: string): Promise<Language[]>;
  getChapters(mangaID: string, language?: string): Promise<NewChapter[]>;
  getChapterImages(chapterID: string): Promise<string[]>;
  getImageHeaders?(chapterId?: string): Record<string, string>;
}
