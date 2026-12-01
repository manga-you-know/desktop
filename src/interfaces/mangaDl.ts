import type { Language } from "@/types";
import type { NewChapter } from "@/types/chapter";
import type { NewFavorite } from "@/types/favorite";

export interface MangaDl {
  baseUrl: string;
  isMultiLanguage: boolean;
  search(
    query: string,
    page: number,
    nsfw: boolean,
  ): Promise<{
    mangas: NewFavorite[];
    hasNextPage: boolean;
  }>;
  getMangaById(id: string): Promise<NewFavorite>;
  getFavoriteLanguages?(favoriteID: string): Promise<Language[]>;
  getChapters(favoriteID: string, language?: string): Promise<NewChapter[]>;
  getChapterImages(chapterID: string): Promise<string[]>;
  getImageHeaders?(chapterId?: string): Record<string, string>;
}
