import { readFile } from "node:fs/promises";
import path from "node:path";

/** One ayah inside a mushaf page, keyed short to keep the per-page payload small. */
export type MushafAyah = {
  s: number;
  a: number;
  t: string;
  /** 1 when the source basmala was split out of this first ayah. */
  b?: 1;
  sajda?: 1;
};

export type MushafPage = {
  page: number;
  juz: number | null;
  hizb: number | null;
  surahs: { id: number; name: string }[];
  ayahs: MushafAyah[];
};

export type MushafIndex = {
  pages: { p: number; juz: number | null; surahs: number[] }[];
  surahs: { id: number; name: string; slug: string; ayahs: number; place: string; page?: number }[];
};

export const MUSHAF_TOTAL_PAGES = 604;

const DIR = path.join(process.cwd(), "public", "mushaf");

export function isValidPage(page: number): boolean {
  return Number.isInteger(page) && page >= 1 && page <= MUSHAF_TOTAL_PAGES;
}

/**
 * The worker has no filesystem, so the same JSON is read from disk in local dev
 * and fetched from the site's own static assets in production.
 */
async function readMushafJson<T>(relative: string): Promise<T> {
  try {
    return JSON.parse(await readFile(path.join(DIR, relative), "utf8")) as T;
  } catch {
    const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
    const origin = base || "https://zikr.mohamed-alaa7785.workers.dev";
    const response = await fetch(`${origin}/mushaf/${relative}`, { cache: "force-cache" });
    if (!response.ok) throw new Error(`mushaf asset ${relative} unavailable: ${response.status}`);
    return (await response.json()) as T;
  }
}

export async function readMushafIndex(): Promise<MushafIndex> {
  return readMushafJson<MushafIndex>("index.json");
}

export async function readMushafPage(page: number): Promise<MushafPage> {
  if (!isValidPage(page)) throw new Error(`mushaf page out of range: ${page}`);
  return readMushafJson<MushafPage>(`pages/${String(page).padStart(3, "0")}.json`);
}

export type MushafReciter = { code: string; name: string; template: string };

export async function readMushafReciters(): Promise<MushafReciter[]> {
  return readMushafJson<MushafReciter[]>("reciters.json");
}
