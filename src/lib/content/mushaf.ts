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

export async function readMushafIndex(): Promise<MushafIndex> {
  return JSON.parse(await readFile(path.join(DIR, "index.json"), "utf8")) as MushafIndex;
}

export async function readMushafPage(page: number): Promise<MushafPage> {
  if (!isValidPage(page)) throw new Error(`mushaf page out of range: ${page}`);
  const file = path.join(DIR, "pages", `${String(page).padStart(3, "0")}.json`);
  return JSON.parse(await readFile(file, "utf8")) as MushafPage;
}

export type MushafReciter = { code: string; name: string; template: string };

export async function readMushafReciters(): Promise<MushafReciter[]> {
  return JSON.parse(await readFile(path.join(DIR, "reciters.json"), "utf8")) as MushafReciter[];
}
