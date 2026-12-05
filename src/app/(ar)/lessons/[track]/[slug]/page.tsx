import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/container";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/site";
import { getLesson } from "@/lib/content/lessons";

export const revalidate = 3600;

export async function generateStaticParams() {
  const { readLessonTracks, visibleLessons } = await import("@/lib/content/lessons");
  const tracks = await readLessonTracks();
  return tracks.flatMap((track) =>
    visibleLessons(track).map((lesson) => ({ track: track.track, slug: lesson.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ track: string; slug: string }>;
}): Promise<Metadata> {
  const { track, slug } = await params;
  const found = await getLesson(track, slug);
  if (!found) return pageMetadata({ title: "درس", description: "دروس ذِكرٌ.", path: `/lessons/${track}/${slug}` });
  return pageMetadata({
    title: found.lesson.title,
    description: found.lesson.summary ?? found.track.subtitle,
    path: `/lessons/${found.track.track}/${found.lesson.slug}`,
  });
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ track: string; slug: string }>;
}) {
  const { track, slug } = await params;
  const found = await getLesson(track, slug);
  if (!found) notFound();
  const { track: parent, lesson, previous, next } = found;

  return (
    <Container className="py-12 space-y-8 max-w-3xl">
      <header className="space-y-3">
        <Link href={`/lessons/${parent.track}`} className="text-sm text-brand-gold/70 hover:underline">
          ← {parent.title}
        </Link>
        <h1 className="text-3xl font-bold text-brand-gold leading-snug">{lesson.title}</h1>
        <p className="text-sm text-brand-cream/50">
          الدرس {lesson.order} من {parent.lessons.length}
          {lesson.minutes ? ` · ${lesson.minutes} دقايق قراية` : ""}
        </p>
        {lesson.summary ? <p className="text-lg leading-8 arabic-muted">{lesson.summary}</p> : null}
      </header>

      <article className="space-y-4">
        {(lesson.rules ?? []).map((rule, index) => (
          <Card key={rule.title} className="p-5 space-y-2">
            <h2 className="text-lg font-bold text-brand-gold">
              {index + 1}. {rule.title}
            </h2>
            <p className="leading-8 arabic-muted">{rule.body}</p>
          </Card>
        ))}
      </article>

      {lesson.drill ? (
        <Card className="p-5 space-y-2 border-brand-gold/30">
          <h2 className="text-lg font-bold text-brand-gold">تمرين</h2>
          <p className="leading-8 arabic-muted">{lesson.drill}</p>
        </Card>
      ) : null}

      <nav className="flex items-center justify-between gap-3 pt-2">
        {previous ? (
          <Button href={`/lessons/${parent.track}/${previous.slug}`} variant="secondary">
            → {previous.title}
          </Button>
        ) : (
          <span />
        )}
        {next ? (
          <Button href={`/lessons/${parent.track}/${next.slug}`}>
            {next.title} ←
          </Button>
        ) : (
          <Button href={`/lessons/${parent.track}`} variant="secondary">
            رجع لفهرس الدروس
          </Button>
        )}
      </nav>

      {parent.source ? (
        <p className="text-xs leading-6 text-brand-cream/40">
          المصدر: {parent.source.name}
          {parent.source.note ? ` — ${parent.source.note}` : ""}
        </p>
      ) : null}
    </Container>
  );
}
