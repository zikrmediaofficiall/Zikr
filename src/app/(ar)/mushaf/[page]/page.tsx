import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MushafReader } from "@/features/quran/components/mushaf-reader";
import {
  MUSHAF_TOTAL_PAGES,
  isValidPage,
  readMushafIndex,
  readMushafPage,
  readMushafReciters,
  type MushafPage,
} from "@/lib/content/mushaf";
import { pageMetadata } from "@/lib/site";

type PageProps = { params: Promise<{ page: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from({ length: MUSHAF_TOTAL_PAGES }, (_, index) => ({ page: String(index + 1) }));
}

function describe(data: MushafPage): string {
  const names = data.surahs.map((surah) => `سورة ${surah.name}`).join(" و");
  return names || `صفحة ${data.page}`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { page } = await params;
  const number = Number(page);
  if (!isValidPage(number)) {
    return pageMetadata({
      title: "المصحف الشريف | ذِكرٌ",
      description: "المصحف الشريف كاملًا بالرسم العثماني على 604 صفحة.",
      path: "/mushaf",
    });
  }
  const data = await readMushafPage(number);
  return pageMetadata({
    title: `${describe(data)} · صفحة ${number} من المصحف | ذِكرٌ`,
    description: `صفحة ${number} من المصحف الشريف (${describe(data)}) بالرسم العثماني، جزء ${data.juz ?? "—"}.`,
    path: `/mushaf/${number}`,
  });
}

export default async function MushafPageRoute({ params }: PageProps) {
  const { page } = await params;
  const number = Number(page);
  if (!isValidPage(number)) notFound();

  const [data, prev, next, reciters, index] = await Promise.all([
    readMushafPage(number),
    number > 1 ? readMushafPage(number - 1) : Promise.resolve(null),
    number < MUSHAF_TOTAL_PAGES ? readMushafPage(number + 1) : Promise.resolve(null),
    readMushafReciters(),
    readMushafIndex(),
  ]);

  return (
    <main dir="rtl" className="min-h-screen bg-[#050b09] pb-16">
      <MushafReader
        initialPage={data}
        prevPage={prev}
        nextPage={next}
        totalPages={MUSHAF_TOTAL_PAGES}
        reciters={reciters}
        surahsIndex={index.surahs.map((row) => ({ id: row.id, name: row.name, ayahs: row.ayahs }))}
      />
    </main>
  );
}
