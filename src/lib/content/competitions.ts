import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Competitions live as files so the admin flow can publish one with a start
 * and an end date, and nothing shows before the admin publishes it.
 */
export type CompetitionFile = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  prize: string | null;
  rules: string | null;
  imageUrl: string | null;
  starts_at: string | null;
  ends_at: string | null;
  published: boolean;
};

const DIR = path.join(process.cwd(), "content", "competitions");

let cache: CompetitionFile[] | null = null;

export async function readCompetitionFiles(): Promise<CompetitionFile[]> {
  if (cache) return cache;
  let files: string[] = [];
  try {
    // Recursive so a generated series file (content/competitions/series/*.json)
    // is picked up like a single competition file.
    const entries = await readdir(DIR, { withFileTypes: true, recursive: true });
    files = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => path.relative(DIR, path.join(entry.parentPath, entry.name)))
      .filter((file) => !file.startsWith(`data${path.sep}`));
  } catch {
    cache = [];
    return cache;
  }
  const rows: CompetitionFile[] = [];
  for (const file of files) {
    try {
      const parsed = JSON.parse(await readFile(path.join(DIR, file), "utf8")) as
        | CompetitionFile
        | CompetitionFile[];
      // A series file holds an array of generated competitions; a single file
      // holds one. Both feed the same visibility rules.
      if (Array.isArray(parsed)) rows.push(...parsed);
      else rows.push(parsed);
    } catch (error) {
      console.error(`[competitions] unreadable file ${file}:`, error);
    }
  }
  cache = rows;
  return rows;
}

/**
 * A competition is visible only when the admin has published it AND the clock
 * is inside its window. A missing end date means it runs until unpublished.
 */
export function isCompetitionVisible(competition: CompetitionFile, now: Date = new Date()): boolean {
  if (competition.published !== true) return false;
  const start = competition.starts_at ? new Date(competition.starts_at) : null;
  const end = competition.ends_at ? new Date(competition.ends_at) : null;
  if (start && Number.isNaN(start.getTime())) return false;
  if (end && Number.isNaN(end.getTime())) return false;
  if (start && now.getTime() < start.getTime()) return false;
  if (end && now.getTime() >= end.getTime()) return false;
  return true;
}

export async function getVisibleCompetitionFiles(now: Date = new Date(), limit = 20): Promise<CompetitionFile[]> {
  const rows = await readCompetitionFiles();
  return rows
    .filter((row) => isCompetitionVisible(row, now))
    .sort((a, b) => (b.starts_at ?? "").localeCompare(a.starts_at ?? ""))
    .slice(0, limit);
}

export async function getCompetitionCounts(now: Date = new Date()) {
  const rows = await readCompetitionFiles();
  return {
    total: rows.length,
    draft: rows.filter((row) => row.published !== true).length,
    scheduled: rows.filter((row) => row.published === true && row.starts_at && new Date(row.starts_at) > now).length,
    live: rows.filter((row) => isCompetitionVisible(row, now)).length,
    ended: rows.filter((row) => row.published === true && row.ends_at && new Date(row.ends_at) <= now).length,
  };
}
