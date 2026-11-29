import { fetch } from "@tauri-apps/plugin-http";
import type { MangaDl } from "@/interfaces";
import type { Favorite, Chapter, Language } from "@/types";
import { LANGUAGE_LABELS } from "@/constants";
import type { NewFavorite } from "@/types/favorite";

export class MangaDexDl implements MangaDl {
  baseUrl = "https://mangadex.org";
  apiUrl = "https://api.mangadex.org";
  isMultiLanguage = true;

  getMangaById(_id: string): Promise<Favorite> {
    throw new Error("Method not implemented.");
  }

  async search(query: string, page: number) {
    const response = await fetch(
      `${this.apiUrl}/manga?includes[]=cover_art&order[relevance]=desc&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica&contentRating[]=pornographic&title=${encodeURIComponent(
        query,
      )}&limit=20&offset=${(page - 1) * 20}`,
    );
    if (!response || !response.ok) {
      throw new Error(`Failed to search ${query} ${response.status}`);
    }
    const responseJson = await response.json();
    const listMangas: NewFavorite[] = [];
    for (const manga of await responseJson.data) {
      let idFilename = "";
      for (const type of manga.relationships) {
        if (type.type === "cover_art") {
          idFilename = type.attributes.fileName;
        }
      }
      const titleName = manga.attributes.title.en
        ? manga.attributes.title.en
        : manga.attributes.title[Object.keys(manga.attributes.title)[0]];

      listMangas.push({
        sourceId: manga.id,
        name: titleName,
        folderName: encodeURIComponent(titleName),
        link: `https://mangadex.org/title/${manga.id}`,
        //@ts-ignore
        extraName: manga.attributes.altTitles?.length
          ? (Object.values(
            manga.attributes.altTitles[
            Math.floor(Math.random() * manga.attributes.altTitles.length)
            ],
          )[0] ?? "")
          : "",
        description: manga.attributes.description.en,
        cover: `https://uploads.mangadex.org/covers/${manga.id}/${idFilename}`,
        source: "MangaDex",
      });
    }

    return {
      mangas: listMangas,
      hasNextPage: responseJson.total > page * 20 && listMangas.length === 20,
    };
  }

  async getFavoriteLanguages(favoriteId: string): Promise<Language[]> {
    const response = await fetch(`${this.apiUrl}/manga/${favoriteId}`);
    if (!response || !response.ok) {
      throw new Error(`Failed to get favorite languages ${favoriteId}`);
    }
    const responseJson = await response.json();
    const languages: Language[] = [];
    responseJson.data.attributes.availableTranslatedLanguages.forEach(
      (language: string) => {
        languages.push({
          id: language,
          label: LANGUAGE_LABELS[language] ?? language,
        });
      },
    );
    return languages;
  }

  // async searchAuthor(entry: string, limit: number = 5): Promise<any | boolean> {
  //   const response = await fetch('https://api.mangadex.org/author', {
  //     method: 'GET',
  //     query: {
  //       'name': entry,
  //       'limit': limit,
  //     },
  //   });

  //   if (!response || !response.data) {
  //     return false;
  //   }
  //   return await response.json();
  // }

  async getChapters(
    mangaId: string,
    language = "en",
    limit = 500,
  ): Promise<Chapter[]> {
    let offset = 0;
    const chaptersList: any[] = [];
    while (true) {
      const response = await fetch(
        `${this.apiUrl}/manga/${mangaId}/feed?limit=${limit}&translatedLanguage[]=${language}&includes[]=scanlation_group&order[chapter]=desc&includeExternalUrl=0&offset=${offset}`,
      );
      const responseJson = await response.json();
      if (!response || !response.ok || responseJson.data.length === 0) {
        break;
      }
      chaptersList.push(...responseJson.data);
      if (chaptersList.length >= responseJson.total) {
        break;
      }
      offset += limit;
    }
    return chaptersList.map((chapter) => {
      return {
        number:
          chapter.attributes.chapter ?? chapter.attributes.title ?? chapter.id,
        title: chapter.attributes.title,
        chapter_id: chapter.id,
        source: "MangaDex",
        language: language,
        scan: chapter.relationships?.filter(
          (r: any) => r.type === "scanlation_group",
        )[0]?.attributes.name,
      };
    });
  }

  async getChapterImages(chapterId: string): Promise<string[]> {
    const response = await fetch(
      `${this.apiUrl}/at-home/server/${chapterId}?forcePort443=false`,
    );

    if (response.status !== 200) {
      throw new Error(
        `Failed to get chapter images ${chapterId} ${response.status}`,
      );
    }

    const chapter = await response.json();
    const chapterImgs: string[] = chapter.chapter.data.map(
      (img: string) => `${chapter.baseUrl}/data/${chapter.chapter.hash}/${img}`,
    );

    return chapterImgs;
  }
}
