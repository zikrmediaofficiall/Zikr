import assert from "node:assert/strict";
import {
  DEFAULT_QURAN_VIDEO_RECITER,
  QURAN_VIDEO_RECITERS,
  quranAyahAudioUrl,
  quranReciterAttribution,
  resolveQuranVideoReciter,
} from "../../src/features/videos/services/quran-reciter";

assert.equal(resolveQuranVideoReciter(undefined).code, DEFAULT_QURAN_VIDEO_RECITER);
assert.equal(resolveQuranVideoReciter("nonsense").code, DEFAULT_QURAN_VIDEO_RECITER, "an unknown reciter falls back to the verified default");
assert.equal(resolveQuranVideoReciter("Sudais").nameAr, "عبد الرحمن السديس");
assert.equal(resolveQuranVideoReciter("Shuraym").code, "Shuraym");

assert.equal(
  quranAyahAudioUrl(resolveQuranVideoReciter("Alafasy"), 1, 1),
  "https://verses.quran.com/Alafasy/mp3/001001.mp3",
);
assert.equal(
  quranAyahAudioUrl(resolveQuranVideoReciter("Sudais"), 4, 10),
  "https://verses.quran.com/Sudais/mp3/004010.mp3",
);
assert.equal(
  quranAyahAudioUrl(resolveQuranVideoReciter("Shuraym"), 114, 6),
  "https://verses.quran.com/Shuraym/mp3/114006.mp3",
);
assert.throws(() => quranAyahAudioUrl(resolveQuranVideoReciter("Alafasy"), 115, 1));
assert.throws(() => quranAyahAudioUrl(resolveQuranVideoReciter("Alafasy"), 1, 0));

assert.equal(quranReciterAttribution(resolveQuranVideoReciter("Alafasy")), "تلاوة: مشاري راشد العفاسي");
for (const reciter of QURAN_VIDEO_RECITERS) {
  assert.ok(reciter.baseUrl.startsWith("https://verses.quran.com/"), "recitation audio must come from the verified per-ayah CDN");
}

console.log("quran video reciter contracts passed");
