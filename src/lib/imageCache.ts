import { fetch } from "@tauri-apps/plugin-http";
import { exists, mkdir, readDir, writeFile } from "@tauri-apps/plugin-fs";
import { appDataDir, join, sep } from "@tauri-apps/api/path";
import { convertFileSrc } from "@tauri-apps/api/core";

const COVERS_DIR = "cache/covers";

const index = new Map<string, string>(); // hash -> filename
const urlCache = new Map<string, string>(); // source url -> asset url
const inflight = new Map<string, Promise<string>>();

let dir: string | null = null;
let SEP = "/";
let initPromise: Promise<void> | null = null;

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

function hash(str: string): string {
  let h1 = 0xdeadbeef,
    h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

export function initImageCache(): Promise<void> {
  return (initPromise ??= (async () => {
    SEP = sep();
    const d = await join(await appDataDir(), COVERS_DIR);
    if (!(await exists(d))) await mkdir(d, { recursive: true });
    for (const f of await readDir(d)) {
      if (f.isFile) index.set(f.name.replace(/\.[^.]+$/, ""), f.name);
    }
    dir = d;
  })());
}

export function getCachedSync(url: string): string | null {
  const memo = urlCache.get(url);
  if (memo) return memo;
  if (!dir) return null;
  const name = index.get(hash(url));
  if (!name) return null;
  const u = convertFileSrc(dir + SEP + name);
  urlCache.set(url, u);
  return u;
}

async function download(
  url: string,
  headers: Record<string, string>,
): Promise<string> {
  await initImageCache();
  const hit = getCachedSync(url);
  if (hit) return hit;

  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const type = res.headers.get("content-type")?.split(";")[0].trim() ?? "";
  if (!type.startsWith("image/")) throw new Error(`Not an image: ${type}`);

  const bytes = new Uint8Array(await res.arrayBuffer());
  const key = hash(url);
  const name = `${key}.${EXT[type] ?? "img"}`;

  try {
    await writeFile(dir + SEP + name, bytes);
    index.set(key, name);
    return getCachedSync(url)!;
  } catch (e) {
    console.warn("cover cache write failed", e);
    return URL.createObjectURL(new Blob([bytes], { type }));
  }
}

export function loadCachedImage(
  url: string,
  headers: Record<string, string> = {},
): Promise<string> {
  let p = inflight.get(url);
  if (!p) {
    p = download(url, headers).finally(() => inflight.delete(url));
    inflight.set(url, p);
  }
  return p;
}
