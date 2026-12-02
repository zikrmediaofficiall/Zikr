import "server-only";

import { supabaseServerAnonRequest } from "@/lib/supabase/server";
import type { Locale } from "@/lib/i18n";
import {
  parseAyahId,
  parseHadithId,
  type ContentRef,
  type ContentType,
  type RelatedItem,
  type RelationKind,
} from "@/features/relations/types";

/**
 * Reads the relation edges for one piece of content and hydrates them into renderable
 * items. Every surface calls this one function, so "related content" means the same
 * thing on the ayah page, the hadith page, the story page, the video page and the
 * occasion page.
 *
 * It never throws and never blocks a page: if the relation table is not deployed yet or
 * the read fails, the section simply does not render.
 */

interface RelationRow {
  from_type: string;
  from_id: string;
  to_type: string;
  to_id: string;
  kind: string;
  weight: number;
  origin: string;
}

const DEFAULT_LIMIT = 12;

function inList(values: readonly string[]): string {
  return `(${values.map((value) => `"${value.replace(/"/g, '')}"`).join(",")})`;
}

/** Route for a piece of content. One place, so a link can never disagree with a page. */
export function contentHref(type: ContentType, id: string, locale: Locale = "ar"): string {
  const prefix = locale === "en" ? "/en" : "";
  switch (type) {
    case "ayah": {
      const parsed = parseAyahId(id);
      return parsed ? `${prefix}/quran/${parsed.surah}/${parsed.ayah}` : `${prefix}/quran`;
    }
    case "surah":
      return `${prefix}/quran/${id}`;
    case "tafsir": {
      const parsed = parseAyahId(id);
      return parsed ? `${prefix}/quran/${parsed.surah}/${parsed.ayah}#tafsir` : `${prefix}/tafsir`;
    }
    case "hadith": {
      const parsed = parseHadithId(id);
      return parsed ? `${prefix}/hadith/${parsed.book}/${parsed.number}` : `${prefix}/hadith`;
    }
    case "story":
      return `${prefix}/stories/${id}`;
    case "dua":
      return `${prefix}/dua/${id}`;
    case "video":
      return `${prefix}/videos/${id}`;
    case "occasion":
      return `${prefix}/occasions/${id}`;
    case "prophet":
      return `${prefix}/prophets/${id}`;
    case "article":
      return `${prefix}/articles/${id}`;
    default:
      return `${prefix}/`;
  }
}

const TYPE_LABEL: Record<ContentType, { ar: string; en: string }> = {
  ayah: { ar: "آية", en: "Verse" },
  surah: { ar: "سورة", en: "Surah" },
  hadith: { ar: "حديث", en: "Hadith" },
  story: { ar: "قصة", en: "Story" },
  dua: { ar: "دعاء", en: "Dua" },
  video: { ar: "فيديو", en: "Video" },
  occasion: { ar: "مناسبة", en: "Occasion" },
  prophet: { ar: "نبي", en: "Prophet" },
  tafsir: { ar: "تفسير", en: "Tafsir" },
  article: { ar: "مقال", en: "Article" },
};

export function typeLabel(type: ContentType, locale: Locale = "ar"): string {
  return TYPE_LABEL[type]?.[locale === "en" ? "en" : "ar"] ?? type;
}

interface Hydrated {
  title: string;
  subtitle?: string;
}

function shortText(value: string | null | undefined, max = 120): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

async function hydrateAyahs(ids: string[], locale: Locale): Promise<Map<string, Hydrated>> {
  const out = new Map<string, Hydrated>();
  const parsed = ids
    .map((id) => ({ id, parts: parseAyahId(id) }))
    .filter((entry): entry is { id: string; parts: { surah: number; ayah: number } } => entry.parts !== null);
  if (parsed.length === 0) return out;

  const surahNumbers = [...new Set(parsed.map((entry) => entry.parts.surah))];
  const [surahs, ayahs] = await Promise.all([
    supabaseServerAnonRequest<{ id: number; name_ar: string; name_en: string | null }[]>(
      `/rest/v1/quran_surahs?select=id,name_ar,name_en&id=in.${inList(surahNumbers.map(String))}`,
    ).catch(() => []),
    supabaseServerAnonRequest<{ surah_id: number; ayah_number: number; text_ar: string | null; text_en: string | null }[]>(
      `/rest/v1/quran_ayahs?select=surah_id,ayah_number,text_ar,text_en&surah_id=in.${inList(surahNumbers.map(String))}`,
    ).catch(() => []),
  ]);

  const surahName = new Map<number, string>();
  for (const surah of surahs ?? []) {
    surahName.set(surah.id, (locale === "en" ? surah.name_en : surah.name_ar) ?? surah.name_ar);
  }
  const ayahText = new Map<string, string>();
  for (const ayah of ayahs ?? []) {
    const text = locale === "en" ? ayah.text_en : ayah.text_ar;
    if (text) ayahText.set(`${ayah.surah_id}:${ayah.ayah_number}`, text);
  }

  for (const entry of parsed) {
    const name = surahName.get(entry.parts.surah);
    out.set(entry.id, {
      title: locale === "en"
        ? `${name ?? `Surah ${entry.parts.surah}`} · verse ${entry.parts.ayah}`
        : `${name ?? `سورة ${entry.parts.surah}`} · الآية ${entry.parts.ayah}`,
      subtitle: shortText(ayahText.get(entry.id)),
    });
  }
  return out;
}

async function hydrateHadiths(ids: string[], locale: Locale): Promise<Map<string, Hydrated>> {
  const out = new Map<string, Hydrated>();
  const parsed = ids
    .map((id) => ({ id, parts: parseHadithId(id) }))
    .filter((entry): entry is { id: string; parts: { book: string; number: string } } => entry.parts !== null);
  if (parsed.length === 0) return out;

  const books = [...new Set(parsed.map((entry) => entry.parts.book))];
  const bookRows = await supabaseServerAnonRequest<{ id: string; slug: string; name_ar: string; name_en: string | null }[]>(
    `/rest/v1/hadith_books?select=id,slug,name_ar,name_en&slug=in.${inList(books)}`,
  ).catch(() => []);
  const bookById = new Map((bookRows ?? []).map((row) => [row.id, row]));
  if (bookById.size === 0) return out;

  const rows = await supabaseServerAnonRequest<{ book_id: string; hadith_number: string; text_ar: string | null; text_en: string | null }[]>(
    `/rest/v1/hadiths?select=book_id,hadith_number,text_ar,text_en&book_id=in.${inList([...bookById.keys()])}&published=eq.true`,
  ).catch(() => []);

  const byNumber = new Map<string, { text_ar: string | null; text_en: string | null }>();
  for (const row of rows ?? []) {
    const book = bookById.get(row.book_id);
    if (!book) continue;
    byNumber.set(`${book.slug}:${row.hadith_number}`, row);
  }

  for (const entry of parsed) {
    const book = bookRows?.find((row) => row.slug === entry.parts.book);
    const row = byNumber.get(entry.id);
    const bookName = (locale === "en" ? book?.name_en : book?.name_ar) ?? entry.parts.book;
    out.set(entry.id, {
      title: locale === "en" ? `${bookName} · hadith ${entry.parts.number}` : `${bookName} · حديث ${entry.parts.number}`,
      subtitle: shortText(locale === "en" ? row?.text_en : row?.text_ar),
    });
  }
  return out;
}

async function hydrateSlugs(
  table: "stories" | "prophets" | "islamic_occasions",
  ids: string[],
  locale: Locale,
): Promise<Map<string, Hydrated>> {
  const out = new Map<string, Hydrated>();
  if (ids.length === 0) return out;
  const select = table === "stories" ? "slug,title,summary" : table === "prophets" ? "slug,name_ar,name_en,bio_ar,bio_en" : "slug,name_ar,name_en,meaning_ar,meaning_en";
  const rows = await supabaseServerAnonRequest<Record<string, string | null>[]>(
    `/rest/v1/${table}?select=${select}&slug=in.${inList(ids)}`,
  ).catch(() => []);

  for (const row of rows ?? []) {
    const slug = String(row.slug ?? "");
    if (!slug) continue;
    if (table === "stories") {
      out.set(slug, { title: String(row.title ?? slug), subtitle: shortText(row.summary) });
    } else if (table === "prophets") {
      out.set(slug, {
        title: String((locale === "en" ? row.name_en : row.name_ar) ?? row.name_ar ?? slug),
        subtitle: shortText(locale === "en" ? row.bio_en : row.bio_ar),
      });
    } else {
      out.set(slug, {
        title: String((locale === "en" ? row.name_en : row.name_ar) ?? row.name_ar ?? slug),
        subtitle: shortText(locale === "en" ? row.meaning_en : row.meaning_ar),
      });
    }
  }
  return out;
}

async function hydrateVideos(ids: string[], locale: Locale): Promise<Map<string, Hydrated>> {
  const out = new Map<string, Hydrated>();
  if (ids.length === 0) return out;
  const rows = await supabaseServerAnonRequest<{ id: string; title: string; slug: string | null; description: string | null }[]>(
    `/rest/v1/videos?select=id,title,slug,description&id=in.${inList(ids)}`,
  ).catch(() => []);
  for (const row of rows ?? []) {
    out.set(row.id, { title: row.title, subtitle: shortText(row.description) });
  }
  return out;
}

async function hydrateDuas(ids: string[], locale: Locale): Promise<Map<string, Hydrated>> {
  const out = new Map<string, Hydrated>();
  if (ids.length === 0) return out;
  const rows = await supabaseServerAnonRequest<{ id: string; slug: string | null; title_ar: string; title_en: string | null }[]>(
    `/rest/v1/duas?select=id,slug,title_ar,title_en&id=in.${inList(ids)}`,
  ).catch(() => []);
  for (const row of rows ?? []) {
    out.set(row.id, { title: (locale === "en" ? row.title_en : row.title_ar) ?? row.title_ar });
  }
  return out;
}

/**
 * Related content for one item, newest rules applied, limited and ordered by weight.
 * Returns [] rather than throwing when the relation table is unavailable.
 */
export async function getRelatedContent(
  ref: ContentRef,
  options: { locale?: Locale; limit?: number; kinds?: readonly RelationKind[] } = {},
): Promise<RelatedItem[]> {
  const locale = options.locale ?? "ar";
  const limit = options.limit ?? DEFAULT_LIMIT;

  let rows: RelationRow[] = [];
  try {
    const filter = `or=(and(from_type.eq.${ref.type},from_id.eq.${encodeURIComponent(ref.id)}),and(to_type.eq.${ref.type},to_id.eq.${encodeURIComponent(ref.id)}))`;
    const kindFilter = options.kinds?.length ? `&kind=in.${inList(options.kinds)}` : "";
    rows = await supabaseServerAnonRequest<RelationRow[]>(
      `/rest/v1/content_relations?select=from_type,from_id,to_type,to_id,kind,weight,origin&${filter}${kindFilter}&order=weight.desc&limit=120`,
    );
  } catch {
    return [];
  }
  if (!rows?.length) return [];

  // Keep the far end of each edge, then dedupe on (type, id) keeping the strongest kind.
  const seen = new Map<string, { type: ContentType; id: string; kind: RelationKind; weight: number }>();
  for (const row of rows) {
    const isFrom = row.from_type === ref.type && row.from_id === ref.id;
    const type = (isFrom ? row.to_type : row.from_type) as ContentType;
    const id = isFrom ? row.to_id : row.from_id;
    const key = `${type}:${id}`;
    const existing = seen.get(key);
    if (!existing || row.weight > existing.weight) {
      seen.set(key, { type, id, kind: row.kind as RelationKind, weight: row.weight });
    }
  }

  const byType = new Map<ContentType, string[]>();
  for (const entry of seen.values()) {
    const list = byType.get(entry.type) ?? [];
    list.push(entry.id);
    byType.set(entry.type, list);
  }

  const [ayahs, hadiths, stories, prophets, occasions, videos, duas] = await Promise.all([
    hydrateAyahs(byType.get("ayah") ?? [], locale),
    hydrateHadiths(byType.get("hadith") ?? [], locale),
    hydrateSlugs("stories", byType.get("story") ?? [], locale),
    hydrateSlugs("prophets", byType.get("prophet") ?? [], locale),
    hydrateSlugs("islamic_occasions", byType.get("occasion") ?? [], locale),
    hydrateVideos(byType.get("video") ?? [], locale),
    hydrateDuas(byType.get("dua") ?? [], locale),
  ]);

  const hydrated: Record<string, Map<string, Hydrated>> = {
    ayah: ayahs,
    tafsir: ayahs,
    hadith: hadiths,
    story: stories,
    prophet: prophets,
    occasion: occasions,
    video: videos,
    dua: duas,
  };

  const items: RelatedItem[] = [];
  for (const entry of [...seen.values()].sort((a, b) => b.weight - a.weight)) {
    const meta = hydrated[entry.type]?.get(entry.id);
    if (!meta) continue; // target is unpublished or gone: never link to a dead page
    items.push({
      type: entry.type,
      id: entry.id,
      kind: entry.kind,
      title: meta.title,
      subtitle: meta.subtitle,
      href: contentHref(entry.type, entry.id, locale),
    });
    if (items.length >= limit) break;
  }
  return items;
}

/** Group related items by type, in the order the sections should appear. */
export function groupRelated(items: readonly RelatedItem[]): { type: ContentType; items: RelatedItem[] }[] {
  const order: ContentType[] = ["occasion", "ayah", "tafsir", "hadith", "story", "prophet", "video", "dua", "article", "surah"];
  const groups = new Map<ContentType, RelatedItem[]>();
  for (const item of items) {
    const list = groups.get(item.type) ?? [];
    list.push(item);
    groups.set(item.type, list);
  }
  return order
    .filter((type) => (groups.get(type)?.length ?? 0) > 0)
    .map((type) => ({ type, items: groups.get(type) ?? [] }));
}
