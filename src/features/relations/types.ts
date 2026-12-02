/**
 * The content relation layer.
 *
 * Every surface that shows content also shows what it is connected to: an ayah to its
 * tafsir, its hadith, its story, its videos and its occasion; a hadith to the verses it
 * cites; an occasion to everything that belongs to it; a prophet's story to its ayat,
 * hadith and videos.
 *
 * The edges live in `content_relations` as (from_type, from_id, to_type, to_id, kind).
 * Canonical ids:
 *   ayah     "2:255"            (surah:ayah)
 *   surah    "2"                (surah number)
 *   hadith   "bukhari:1"        (book slug:hadith number)
 *   story    slug
 *   dua      uuid
 *   video    uuid
 *   occasion slug
 *   prophet  slug
 *   tafsir   "2:255"            (the ayah the tafsir belongs to, one row per source)
 *   article  slug
 */

export const CONTENT_TYPES = [
  "ayah",
  "surah",
  "hadith",
  "story",
  "dua",
  "video",
  "occasion",
  "prophet",
  "tafsir",
  "article",
] as const;

export type ContentType = (typeof CONTENT_TYPES)[number];

export const RELATION_KINDS = [
  "tafsir",
  "cites",
  "about",
  "mentions",
  "occasion",
  "video",
  "related",
  "prophet",
  "theme",
  "part_of",
] as const;

export type RelationKind = (typeof RELATION_KINDS)[number];

export interface ContentRef {
  type: ContentType;
  id: string;
}

export interface ContentRelation extends ContentRef {
  kind: RelationKind;
  weight: number;
  origin: "auto" | "curated";
}

/** A related item ready to render: title, href and an optional second line. */
export interface RelatedItem extends ContentRef {
  kind: RelationKind;
  title: string;
  subtitle?: string;
  href: string;
}

export function isContentType(value: string): value is ContentType {
  return (CONTENT_TYPES as readonly string[]).includes(value);
}

export function isRelationKind(value: string): value is RelationKind {
  return (RELATION_KINDS as readonly string[]).includes(value);
}

/** Build a canonical ayah id. */
export function ayahId(surah: number | string, ayah: number | string): string {
  return `${surah}:${ayah}`;
}

/** Build a canonical hadith id. */
export function hadithId(bookSlug: string, number: number | string): string {
  return `${bookSlug}:${number}`;
}

/** Parse "2:255" into its parts, or null when the shape is wrong. */
export function parseAyahId(id: string): { surah: number; ayah: number } | null {
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(id.trim());
  if (!match) return null;
  const surah = Number(match[1]);
  const ayah = Number(match[2]);
  if (surah < 1 || surah > 114 || ayah < 1) return null;
  return { surah, ayah };
}

/** Parse "bukhari:1" into its parts, or null. */
export function parseHadithId(id: string): { book: string; number: string } | null {
  const index = id.lastIndexOf(":");
  if (index <= 0) return null;
  const book = id.slice(0, index).trim();
  const number = id.slice(index + 1).trim();
  if (!book || !number) return null;
  return { book, number };
}
