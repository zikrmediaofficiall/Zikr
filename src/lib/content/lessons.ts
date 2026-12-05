import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Lessons live as files, one file per track, so a lesson can be reviewed and
 * published without touching code. A lesson with `published: false` (or
 * `status: "draft"`) is counted but never rendered.
 */
export type LessonRule = { title: string; body: string };

export type Lesson = {
  id: string;
  slug: string;
  order: number;
  title: string;
  minutes?: number;
  summary?: string;
  rules?: LessonRule[];
  drill?: string;
  unit?: string;
  question?: string | null;
  body?: string | null;
  evidence?: string[];
  status?: string;
  published?: boolean;
};

export type LessonTrack = {
  track: string;
  title: string;
  subtitle: string;
  status?: string;
  source?: { name: string; note?: string };
  units?: { id: string; title: string; order: number; lessons: string[] }[];
  lessons: Lesson[];
};

const DIR = path.join(process.cwd(), "content", "lessons");

let cache: LessonTrack[] | null = null;

export function isLessonVisible(lesson: Lesson): boolean {
  if (lesson.published === false) return false;
  if (lesson.status === "draft") return false;
  return Array.isArray(lesson.rules) && lesson.rules.length > 0;
}

export async function readLessonTracks(): Promise<LessonTrack[]> {
  if (cache) return cache;
  let files: string[] = [];
  try {
    files = (await readdir(DIR)).filter((name) => name.endsWith(".json")).sort();
  } catch {
    cache = [];
    return cache;
  }
  const tracks: LessonTrack[] = [];
  for (const file of files) {
    try {
      const parsed = JSON.parse(await readFile(path.join(DIR, file), "utf8")) as LessonTrack;
      if (!parsed?.track || !Array.isArray(parsed.lessons)) continue;
      tracks.push({ ...parsed, lessons: [...parsed.lessons].sort((a, b) => a.order - b.order) });
    } catch (error) {
      console.error(`[lessons] unreadable file ${file}:`, error);
    }
  }
  cache = tracks;
  return cache;
}

export async function getTrack(track: string): Promise<LessonTrack | null> {
  const tracks = await readLessonTracks();
  return tracks.find((row) => row.track === track) ?? null;
}

export function visibleLessons(track: LessonTrack): Lesson[] {
  return track.lessons.filter(isLessonVisible);
}

export async function getLesson(
  track: string,
  slug: string,
): Promise<{ track: LessonTrack; lesson: Lesson; previous: Lesson | null; next: Lesson | null } | null> {
  const found = await getTrack(track);
  if (!found) return null;
  const list = visibleLessons(found);
  const index = list.findIndex((row) => row.slug === slug);
  if (index === -1) return null;
  return {
    track: found,
    lesson: list[index],
    previous: index > 0 ? list[index - 1] : null,
    next: index < list.length - 1 ? list[index + 1] : null,
  };
}
