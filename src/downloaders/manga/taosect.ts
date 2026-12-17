import { fetch } from "@tauri-apps/plugin-http";
import * as cheerio from "cheerio";
import type { MangaDl } from "@/interfaces";
import type { NewChapter } from "@/types/chapter";
import type { NewManga } from "@/types/favorite";
import type { MangaStatus } from "@/types/status";

interface TagDto {
  nome: string;
}

interface ProjectInfoDto {
  arte?: string;
  generos?: TagDto[];
  titulo_pais_origem?: string;
  roteiro?: string;
  serializacao?: string;
  status_scan?: TagDto | null;
}

interface ProjectDto {
  title?: { rendered: string };
  content?: { rendered: string };
  informacoes?: ProjectInfoDto;
  thumbnail?: string;
  link?: string;
}

interface ChapterDto {
  post_id?: string;
  id_capitulo?: string;
  nome_capitulo?: string;
  slug?: string;
  data_insercao?: string;
  paginas?: string[];
}

const API = "wp-json/wp/v2";
const SOURCE = "Taosect";
const SCANLATOR = "Tao Sect";
const PROJECTS_PER_PAGE = 18;
const PROJECT_FIELDS = "title,thumbnail,link";
const DETAIL_FIELDS = "title,informacoes,content,thumbnail,link";
const CHAPTER_FIELDS = "nome_capitulo,post_id,slug,data_insercao";
const LANGUAGE = "pt-br";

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

function toStatus(name: string | undefined): MangaStatus {
  switch (name) {
    case "Ativos":
      return "ongoing";
    case "Finalizados":
    case "Oneshots":
      return "completed";
    case "Cancelados":
      return "cancelled";
    default:
      return "unknown";
  }
}

function parseDate(value: string | undefined): Date {
  if (!value) return new Date(0);
  const date = new Date(`${value.replace(" ", "T")}-03:00`);
  return Number.isNaN(date.getTime()) ? new Date(0) : date;
}

export class TaosectDl implements MangaDl {
  baseUrl = "https://taosect.com";
  isMultiLanguage = false;

  headers = {
    accept: "application/json",
    "accept-language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
    referer: "https://taosect.com/",
    "x-requested-with": "XMLHttpRequest",
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  };

  private async api<T>(
    path: string,
    params: Record<string, string>,
  ): Promise<{ data: T; totalPages: number }> {
    const url = new URL(`${this.baseUrl}/${API}/${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

    const response = await fetch(url.toString(), { headers: this.headers });
    if (response.status !== 200) {
      throw new Error(`Request failed (${response.status}): ${path}`);
    }

    return {
      data: (await response.json()) as T,
      totalPages: Number(response.headers.get("x-wp-totalpages") ?? 1),
    };
  }

  private toFavorite(p: ProjectDto): NewManga {
    const realUrl = p.link ?? "";
    const slug = realUrl.split("/").filter(Boolean).pop() ?? "";
    const title = decodeEntities(p.title?.rendered ?? slug);
    const cover = p.thumbnail ?? "";
    return {
      title,
      originalTitle: title,
      sourceId: slug,
      slug,
      currentCover: cover,
      originalCover: cover,
      covers: cover ? [cover] : [],
      realUrl,
      source: SOURCE,
      language: LANGUAGE,
      languageOptions: [LANGUAGE],
    };
  }

  async getMangaById(id: string): Promise<NewManga> {
    const { data } = await this.api<ProjectDto[]>("projetos", {
      slug: id,
      per_page: "1",
      _fields: DETAIL_FIELDS,
    });

    if (data.length === 0) throw new Error("Project not found");

    const project = data[0];
    const info = project.informacoes;

    const body = cheerio
      .load(project.content?.rendered ?? "")
      .text()
      .trim();

    const description = [
      body,
      info?.serializacao && `Serialização: ${info.serializacao}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    return {
      ...this.toFavorite(project),
      description,
      author: info?.roteiro ?? "",
      artist: info?.arte ?? "",
      genre: (info?.generos ?? []).map((g) => decodeEntities(g.nome)),
      alternativeTitles: info?.titulo_pais_origem
        ? [info.titulo_pais_origem]
        : [],
      status: toStatus(info?.status_scan?.nome),
      lastFetched: new Date(),
    };
  }

  async search(query: string, page: number = 1, nsfw: boolean = false) {
    const params: Record<string, string> = {
      page: String(page),
      per_page: String(PROJECTS_PER_PAGE),
      _fields: PROJECT_FIELDS,
    };
    if (query.trim()) params.search = query.trim();

    if (!nsfw) params["mais_18"] = "0";

    const { data, totalPages } = await this.api<ProjectDto[]>(
      "projetos",
      params,
    );

    return {
      mangas: data.map((p) => this.toFavorite(p)),
      hasNextPage: page < totalPages,
    };
  }

  async getChapters(mangaId: string): Promise<NewChapter[]> {
    const { data } = await this.api<ChapterDto[]>("capitulos", {
      projeto: mangaId,
      per_page: "1000",
      order: "desc",
      orderby: "sequencia",
      _fields: CHAPTER_FIELDS,
    });

    if (data.length === 0) throw new Error("Chapters not found");

    if (data[0].post_id) {
      void this.countView(data[0].post_id);
    }

    return data.reverse().map((c, i) => {
      const title = c.nome_capitulo ?? "";
      const slug = c.slug ?? "";
      return {
        source: SOURCE,
        sourceId: mangaId,
        chapterId: `${mangaId}/${slug}`,
        chapterTitle: title,
        chapterNumber: title.match(/\d+(?:\.\d+)?(?:v\d+)?/i)?.[0] ?? "0",
        language: LANGUAGE,
        scanlator: SCANLATOR,
        realUrl: `${this.baseUrl}/leitor-online/projeto/${mangaId}/${slug}/`,
        sourceOrder: i,
        uploadDate: parseDate(c.data_insercao),
      };
    });
  }

  async getChapterImages(chapterId: string): Promise<string[]> {
    const [projectSlug, chapterSlug] = chapterId.split("/");

    const url = new URL(
      `${this.baseUrl}/${API}/capitulos/${encodeURIComponent(projectSlug)}/${encodeURIComponent(chapterSlug)}`,
    );
    url.searchParams.set("_fields", "id_capitulo,paginas,post_id");

    const response = await fetch(url.toString(), { headers: this.headers });
    if (response.status !== 200) {
      throw new Error(`Failed to get chapter images ${response.status}`);
    }

    const data = (await response.json()) as ChapterDto;
    const pages = data.paginas ?? [];

    if (pages.length && data.post_id) {
      void this.countView(data.post_id, data.id_capitulo);
    }

    return pages;
  }

  getImageHeaders(chapterId: string): Record<string, string> {
    return { referer: `${this.baseUrl}/leitor-online/projeto/${chapterId}` };
  }

  private async countView(projectId: string, chapterId?: string) {
    const body = new URLSearchParams({
      action: "update_views_v2",
      projeto: projectId,
    });
    if (chapterId) body.set("capitulo", chapterId);

    try {
      await fetch(`${this.baseUrl}/wp-admin/admin-ajax.php`, {
        method: "POST",
        headers: {
          ...this.headers,
          "content-type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      });
    } catch { }
  }
}
