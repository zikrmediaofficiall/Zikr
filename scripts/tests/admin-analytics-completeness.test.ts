import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ANALYTICS_ROW_LIMITS, isTruncated, partialSources } from "../../src/features/admin/services/analytics-completeness";

assert.equal(isTruncated(499, 500), false);
assert.equal(isTruncated(500, 500), true);
const none = { ok: true, count: 10 };
assert.deepEqual(partialSources({ pageViews: none, auditEvents: none, videoRequests: none }), []);
assert.deepEqual(
  partialSources({ pageViews: { ok: true, count: ANALYTICS_ROW_LIMITS.pageViews }, auditEvents: none, videoRequests: { ok: true, count: 1000 } }),
  ["زيارات لوحة التحكم", "أداء القوالب البصرية"],
);
assert.deepEqual(
  partialSources({ pageViews: { ok: false, count: 500 }, auditEvents: none, videoRequests: none }),
  [],
  "failed sources are reported as unavailable, not partial",
);
const svc = readFileSync("src/features/admin/services/analytics.ts", "utf8");
for (const [name, limit] of [["admin_page_views", 500], ["admin_audit_events", 500], ["video_generation_requests", 1000]] as const) {
  const re = new RegExp(`${name}[^\`]*?limit=${limit}`, "s");
  assert.ok(re.test(svc), `${name} query limit must match ANALYTICS_ROW_LIMITS (${limit})`);
}
assert.ok(svc.includes("partialSources(") && svc.includes("generatedAt"));

// Review finding P2: a failed revenue read on the OMNIS growth page used to fall
// back to an empty list, which reads as "no revenue recorded" instead of an error.
const growthPage = readFileSync("src/app/admin/omnis/growth/page.tsx", "utf8");
assert.match(growthPage, /let revenueError: string \| null = null;/, "the revenue read must track its own failure state");
assert.match(growthPage, /تعذرت قراءة الإيرادات المحفوظة/, "the page must say the revenue numbers are unknown, not zero");
assert.ok(growthPage.includes('{revenueError ? <p role="alert"'), "the revenue failure must be rendered to the admin");
console.log("Admin analytics completeness contracts passed.");
