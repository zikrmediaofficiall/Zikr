import "server-only";

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

/**
 * Phase 1: articles are read from files in the repository, not from the
 * database. Runtime data (views, counters) stays in the database and is merged
 * at the call site.
 */
export type ArticleFile = {
  id: string;
  slug: string;
  title_ar: string;
  title_en: string | null;
  summary_ar: string | null;
  summary_en: string | null;
  content_ar: string | null;
  content_en: string | null;
  author: string | null;
  category_id: string | null;
  tags: string[] | null;
  featured_image_url: string | null;
  metadata: Record<string, unknown> | null;
  published: boolean | null;
  created_at: string | null;
};

const ARTICLES_DIR = path.join(process.cwd(), "content", "articles");

let cache: ArticleFile[] | null = null;

export async function readArticleFiles(): Promise<ArticleFile[]> {
  if (cache) return cache;
  const files = (await readdir(ARTICLES_DIR)).filter((f) => f.endsWith(".json"));
  const rows: ArticleFile[] = [];
  for (const file of files) {
    const raw = await readFile(path.join(ARTICLES_DIR, file), "utf8");
    rows.push(JSON.parse(raw) as ArticleFile);
  }
  rows.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  cache = rows;
  return rows;
}

export async function findArticleFileBySlug(slug: string): Promise<ArticleFile | null> {
  const rows = await readArticleFiles();
  return rows.find((row) => row.slug === slug) ?? null;
}

export async function listArticleSlugs(): Promise<string[]> {
  const rows = await readArticleFiles();
  return rows.filter((row) => row.published === true).map((row) => row.slug);
}
