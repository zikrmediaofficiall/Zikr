import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailCard, DetailShell } from "@/features/sections/components/detail-shell";
import { pageMetadata } from "@/lib/site";
import { getTrack, visibleLessons } from "@/lib/content/lessons";

export const revalidate = 3600;

export function generateStaticParams() {
  return [{ track: "tajweed" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ track: string }>;
}): Promise<Metadata> {
  const { track } = await params;
  const found = await getTrack(track);
  if (!found) return pageMetadata({ title: "الدروس", description: "دروس ذِكرٌ.", path: `/lessons/${track}` });
  return pageMetadata({
    title: found.title,
    description: found.subtitle,
    path: `/lessons/${found.track}`,
  });
}

export default async function TrackPage({ params }: { params: Promise<{ track: string }> }) {
  const { track } = await params;
  const found = await getTrack(track);
  if (!found) notFound();
  const lessons = visibleLessons(found);

  return (
    <DetailShell
      groupId="read"
      sectionHref="/lessons"
      sectionLabel="الدروس"
      title={found.title}
      subtitle={found.subtitle}
    >
      <ol className="grid gap-3 md:grid-cols-2">
        {lessons.map((lesson, index) => (
          <li key={lesson.id}>
            <Link href={`/lessons/${found.track}/${lesson.slug}`} className="block">
              <DetailCard className="space-y-2 transition-all hover:border-brand-gold/60">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-bold text-[#8a6828]">
                    {index + 1}. {lesson.title}
                  </h2>
                  {lesson.minutes ? (
                    <span className="shrink-0 text-xs text-brand-emeraldDeep/55">{lesson.minutes} دقايق</span>
                  ) : null}
                </div>
                {lesson.summary ? (
                  <p className="text-sm leading-7 text-brand-emeraldDeep/80">{lesson.summary}</p>
                ) : null}
              </DetailCard>
            </Link>
          </li>
        ))}
      </ol>

      {found.source ? (
        <p className="mx-auto max-w-2xl text-center text-xs leading-6 text-brand-emeraldDeep/55">
          المصدر: {found.source.name}
          {found.source.note ? ` — ${found.source.note}` : ""}
        </p>
      ) : null}
    </DetailShell>
  );
}
