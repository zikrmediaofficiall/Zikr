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
 * The worker has no filesystem, so the pages are bundled at build time from one
 * generated file instead of being read per request.
 */
async function mushafBundle(): Promise<{ pages: Record<string, unknown>; index: unknown; reciters: unknown }> {
  const { default: bundle } = await import("../../../content/mushaf/bundle.json");
  return bundle as { pages: Record<string, unknown>; index: unknown; reciters: unknown };
}

export async function readMushafIndex(): Promise<MushafIndex> {
  return (await mushafBundle()).index as MushafIndex;
}

export async function readMushafPage(page: number): Promise<MushafPage> {
  if (!isValidPage(page)) throw new Error(`mushaf page out of range: ${page}`);
  const bundle = await mushafBundle();
  const entry = bundle.pages[String(page)] as MushafPage | undefined;
  if (!entry) throw new Error(`mushaf page missing from bundle: ${page}`);
  return entry;
}

export type MushafReciter = { code: string; name: string; template: string };

export async function readMushafReciters(): Promise<MushafReciter[]> {
  return (await mushafBundle()).reciters as MushafReciter[];
}
