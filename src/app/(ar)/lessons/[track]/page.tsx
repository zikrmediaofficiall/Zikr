import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Card } from "@/components/ui/card";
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
    <Container className="py-12 space-y-8">
      <header className="space-y-3 text-center">
        <Link href="/lessons" className="text-sm text-brand-gold/70 hover:underline">
          ← كل الدروس
        </Link>
        <h1 className="text-4xl font-bold text-brand-gold">{found.title}</h1>
        <p className="max-w-2xl mx-auto text-lg leading-8 arabic-muted">{found.subtitle}</p>
      </header>

      <ol className="grid gap-3 md:grid-cols-2">
        {lessons.map((lesson, index) => (
          <li key={lesson.id}>
            <Link href={`/lessons/${found.track}/${lesson.slug}`} className="block">
              <Card className="p-5 space-y-2 hover:border-brand-gold/50 transition-all">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-lg font-bold text-brand-gold">
                    {index + 1}. {lesson.title}
                  </h2>
                  {lesson.minutes ? (
                    <span className="text-xs text-brand-cream/50 shrink-0">{lesson.minutes} دقايق</span>
                  ) : null}
                </div>
                {lesson.summary ? (
                  <p className="text-sm leading-7 arabic-muted">{lesson.summary}</p>
                ) : null}
              </Card>
            </Link>
          </li>
        ))}
      </ol>

      {found.source ? (
        <p className="text-xs leading-6 text-brand-cream/40 text-center max-w-2xl mx-auto">
          المصدر: {found.source.name}
          {found.source.note ? ` — ${found.source.note}` : ""}
        </p>
      ) : null}
    </Container>
  );
}
