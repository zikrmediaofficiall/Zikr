import { notFound, permanentRedirect } from "next/navigation";

import { readMushafIndex } from "@/lib/content/mushaf";

/**
 * The surah reader is retired: reading, recitation, tafsir, wird, favourites and
 * offline saving all live on the Mushaf page now. Every old /quran/{surah} link
 * (sitemap, search results, wird, continue-reading) lands on the Mushaf page that
 * starts that surah, with a permanent redirect so crawlers move with it.
 */
export const dynamic = "force-dynamic";

export default async function QuranSurahRedirect({
  params,
}: {
  params: Promise<{ surah: string }>;
}) {
  const { surah } = await params;
  const index = await readMushafIndex();
  const row = index.surahs.find(
    (item) => String(item.id) === surah || item.slug === surah,
  );
  if (!row?.page) notFound();
  permanentRedirect(`/mushaf/${row.page}`);
}
