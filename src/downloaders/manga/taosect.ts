import { fetch } from "@tauri-apps/plugin-http";
import * as cheerio from "cheerio";
import type { MangaDl } from "@/interfaces";
import type { Favorite, Chapter } from "@/types";
import type { NewFavorite } from "@/types/favorite";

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

type MangaStatus = "ongoing" | "completed" | "cancelled" | "unknown";

interface TaosectDetails {
  description: string;
  author: string;
  artist: string;
  genres: string[];
  status: MangaStatus;
}

const API = "wp-json/wp/v2";
const PROJECTS_PER_PAGE = 18;
const PROJECT_FIELDS = "title,thumbnail,link";
const DETAIL_FIELDS = "title,informacoes,content,thumbnail,link";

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

  private toFavorite(p: ProjectDto): NewFavorite {
    const link = p.link ?? "";
    const slug = link.split("/").filter(Boolean).pop() ?? "";
    return {
      id: 0,
      sourceId: slug,
      name: decodeEntities(p.title?.rendered ?? slug),
      folderName: slug,
      cover: p.thumbnail ?? "",
      link,
      source: "Taosect",
    };
  }

  async getMangaById(id: string): Promise<Favorite & Partial<TaosectDetails>> {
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
      info?.titulo_pais_origem && `Título original: ${info.titulo_pais_origem}`,
      info?.serializacao && `Serialização: ${info.serializacao}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const details: TaosectDetails = {
      description,
      author: info?.roteiro ?? "",
      artist: info?.arte ?? "",
      genres: (info?.generos ?? []).map((g) => decodeEntities(g.nome)),
      status: toStatus(info?.status_scan?.nome),
    };

    return { ...(this.toFavorite(project) as Favorite), ...details };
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

  async getChapters(mangaId: string): Promise<Chapter[]> {
    const { data } = await this.api<ChapterDto[]>("capitulos", {
      projeto: mangaId,
      per_page: "1000",
      order: "desc",
      orderby: "sequencia",
      _fields: "nome_capitulo,post_id,slug,data_insercao",
    });

    if (data.length === 0) throw new Error("Chapters not found");

    if (data[0].post_id) {
      void this.countView(data[0].post_id);
    }

    const chapters: Chapter[] = data.map((c) => {
      const title = c.nome_capitulo ?? "";
      return {
        number: title.match(/\d+(?:\.\d+)?/)?.[0] ?? "0",
        title,
        chapter_id: `${mangaId}/${c.slug}`,
        source: "Taosect",
        language: "default",
      };
    });

    return chapters.reverse();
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
