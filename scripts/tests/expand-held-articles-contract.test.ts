import assert from "node:assert/strict";
import { checkExpansion, EXPANSION_LIMITS, EXPANSION_TARGET } from "../lib/article-expansion";

const original = {
  title: "خطة حفظ القرآن للمبتدئ",
  content: "نص قصير جدًا عن خطة الحفظ.".repeat(10),
  metadata: { references: [{ url: "https://quran.com/54/17" }] },
  created_at: "2026-11-06T00:00:00Z",
};
const references = [{ url: "https://quran.com/54/17" }];
const deep = ("كلام عربي مفيد عن تنظيم الحفظ والمراجعة اليومية. ").repeat(80) + "https://quran.com/54/17";

const pass = checkExpansion(original, { title: "خطة عملية لحفظ القرآن للمبتدئ", summary: "ملخص", content: deep }, references);
assert.equal(pass.ok, true, "a deep, grounded, Arabic expansion must pass: " + JSON.stringify(pass));

const thin = checkExpansion(original, { title: "خطة عملية لحفظ القرآن", summary: "ملخص", content: "نص قصير" }, references);
assert.deepEqual(thin, { ok: false, reason: "below_depth_bar" }, "thin expansions must never be published");

const ungrounded = checkExpansion(original, { title: "خطة عملية لحفظ القرآن", summary: "ملخص", content: deep.replace("https://quran.com/54/17", "") }, references);
assert.deepEqual(ungrounded, { ok: false, reason: "missing_reference:https://quran.com/54/17" }, "every original reference must survive the expansion");

const attributed = checkExpansion(
  original,
  { title: "خطة عملية لحفظ القرآن", summary: "ملخص", content: deep + "\nقال رسول الله صلى الله عليه وسلم: من حفظ القرآن فقد أفلح." },
  references,
);
assert.deepEqual(attributed, { ok: false, reason: "new_religious_attribution" }, "an expansion may not introduce a new prophetic attribution");

const latin = checkExpansion(original, { title: "خطة عملية لحفظ القرآن", summary: "ملخص", content: ("english words only. ").repeat(200) + "https://quran.com/54/17" }, references);
assert.deepEqual(latin, { ok: false, reason: "not_arabic" }, "the body must be Arabic prose");

assert.ok(EXPANSION_LIMITS.minChars >= 800, "the depth bar must stay meaningful");
assert.ok(EXPANSION_LIMITS.maxChars > EXPANSION_LIMITS.minChars, "the length cap must be above the depth bar");


// The prompt band must sit above the hard bar: the model undershoots the number it is
// asked for, so asking for exactly the bar produced drafts that failed at 1,758 characters.
assert.ok(EXPANSION_TARGET.minChars > EXPANSION_LIMITS.minChars, "the requested band must clear the depth bar");
assert.ok(EXPANSION_TARGET.maxChars <= EXPANSION_LIMITS.maxChars, "the requested band must stay under the length cap");

console.log("Article expansion contract passed: depth, references, attribution and language rules all enforced.");
