import type { Favorite, Chapter, Language } from "@/types";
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
  getChapters(favoriteID: string, language?: string): Promise<Chapter[]>;
  getChapterImages(chapterID: string): Promise<string[]>;
}
