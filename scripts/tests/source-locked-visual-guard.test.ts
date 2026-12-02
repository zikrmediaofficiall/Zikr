import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// A Quran render came back with giant garbled Latin letters behind the verse on
// 2026-12-02 (request 99fce204): the clip library had no match, the router fell
// through to a generative provider, and nothing refused the result.
const job = readFileSync("scripts/jobs/template-video-automation.ts", "utf8");

assert.match(job, /const sourceLockedVisualCategory = \["quran", "hadith", "dua", "adhkar", "story"\]\.includes\(String\(request\.category\)\)/);
assert.match(job, /aiResult\.ok && sourceLockedVisualCategory && aiResult\.provider !== "clip_library"/);
assert.match(job, /aiFallbackReason: "generated-visual-blocked-for-source-locked-content"/);
assert.match(job, /if \(sourceLockedVisualCategory && aiVideoPath && request\.content\?\.aiProvider !== "clip_library"\)/);
assert.match(job, /Source-locked religious content cannot render a generated provider visual/);

const checkAt = job.indexOf("Source-locked religious content cannot render a generated provider visual");
const backgroundAt = job.indexOf("const backgroundPath = aiVideoPath || (");
assert.ok(checkAt > 0 && backgroundAt > checkAt, "the visual guard must run before the background is drawn");

console.log("source-locked-visual-guard: ok");
