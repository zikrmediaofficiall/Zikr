/**
 * Quran videos use a verified human recitation, never TTS. verses.quran.com is
 * the per-ayah CDN the pipeline already trusts, and it serves three reciters at
 * this path; the owner asked for the famous reciters to stay in Quran videos,
 * so the reciter is explicit in the request and in the source attribution.
 */

export type QuranVideoReciter = {
  code: string;
  nameAr: string;
  nameEn: string;
  baseUrl: string;
};

export const QURAN_VIDEO_RECITERS: readonly QuranVideoReciter[] = [
  {
    code: "Alafasy",
    nameAr: "مشاري راشد العفاسي",
    nameEn: "Mishary Rashid Alafasy",
    baseUrl: "https://verses.quran.com/Alafasy/mp3",
  },
  {
    code: "Sudais",
    nameAr: "عبد الرحمن السديس",
    nameEn: "Abdurrahman As-Sudais",
    baseUrl: "https://verses.quran.com/Sudais/mp3",
  },
  {
    code: "Shuraym",
    nameAr: "سعود الشريم",
    nameEn: "Saud Al-Shuraim",
    baseUrl: "https://verses.quran.com/Shuraym/mp3",
  },
];

export const DEFAULT_QURAN_VIDEO_RECITER = "Alafasy";

export function resolveQuranVideoReciter(code: unknown): QuranVideoReciter {
  const wanted = typeof code === "string" ? code.trim() : "";
  return (
    QURAN_VIDEO_RECITERS.find((reciter) => reciter.code === wanted) ??
    QURAN_VIDEO_RECITERS.find((reciter) => reciter.code === DEFAULT_QURAN_VIDEO_RECITER)!
  );
}

/** The ayah file name is the zero-padded surah then ayah, e.g. 001001.mp3. */
export function quranAyahAudioUrl(reciter: QuranVideoReciter, surahId: number, ayahNumber: number): string {
  if (!Number.isSafeInteger(surahId) || surahId < 1 || surahId > 114) {
    throw new RangeError("Quran surah id must be between 1 and 114.");
  }
  if (!Number.isSafeInteger(ayahNumber) || ayahNumber < 1 || ayahNumber > 286) {
    throw new RangeError("Quran ayah number must be between 1 and 286.");
  }
  const file = String(surahId).padStart(3, "0") + String(ayahNumber).padStart(3, "0") + ".mp3";
  return reciter.baseUrl.replace(/\/$/, "") + "/" + file;
}

export function quranReciterAttribution(reciter: QuranVideoReciter): string {
  return "تلاوة: " + reciter.nameAr;
}
