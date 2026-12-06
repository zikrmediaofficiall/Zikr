#!/usr/bin/env node
/**
 * Post-deploy load check.
 *
 * Runs right after `wrangler deploy`: a burst of concurrent requests against the
 * public routes. Any 5xx fails the run, so a deploy that leaves the Worker over
 * its CPU/memory limit (Cloudflare 1102) never passes silently.
 *
 * Usage: node scripts/load-check.mjs [baseUrl] [--concurrency 50] [--rounds 1]
 * Env: LOAD_CHECK_BASE_URL, LOAD_CHECK_REQUIRE_HIT=1 to also require an edge HIT.
 */
const args = process.argv.slice(2);
const base = (
  args.find((arg) => arg.startsWith("http")) ??
  process.env.LOAD_CHECK_BASE_URL ??
  process.env.PRODUCTION_URL ??
  "https://zikr.mediaofficial.workers.dev"
).replace(/\/$/, "");

const flag = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : Number(args[index + 1]);
};

const concurrency = flag("concurrency", 50);
const rounds = flag("rounds", 1);
const requireHit = process.env.LOAD_CHECK_REQUIRE_HIT === "1";

// Every route a visitor lands on, in both locales: a failure class that only
// shows on one page shape (a client page such as /settings, a listing, a detail
// route) must fail the deploy instead of reaching visitors.
const routes = [
  "/",
  "/settings",
  "/profile",
  "/mushaf/2",
  "/lessons",
  "/quran/2",
  "/hadith",
  "/about",
  "/en",
  "/en/mushaf/2",
];

const summary = [];
let failures = 0;

for (const route of routes) {
  const statuses = new Map();
  const cacheStatuses = new Map();
  let slowest = 0;

  for (let round = 0; round < rounds; round += 1) {
    const started = Date.now();
    const responses = await Promise.all(
      Array.from({ length: concurrency }, async () => {
        try {
          const res = await fetch(`${base}${route}`, { redirect: "manual" });
          // Drain the body so the connection is reusable and the timing is real.
          await res.arrayBuffer();
          return { status: res.status, cache: res.headers.get("cf-cache-status") ?? "-" };
        } catch (error) {
          return { status: 0, cache: "error", error: String(error).slice(0, 80) };
        }
      }),
    );
    slowest = Math.max(slowest, Date.now() - started);
    for (const { status, cache } of responses) {
      statuses.set(status, (statuses.get(status) ?? 0) + 1);
      cacheStatuses.set(cache, (cacheStatuses.get(cache) ?? 0) + 1);
      if (status >= 500 || status === 0) failures += 1;
    }
  }

  const byStatus = Object.fromEntries([...statuses.entries()].sort((a, b) => a[0] - b[0]));
  const byCache = Object.fromEntries(cacheStatuses);
  const total = concurrency * rounds;
  const ok = (statuses.get(200) ?? 0) + (statuses.get(308) ?? 0) + (statuses.get(307) ?? 0);
  summary.push({ route, requests: total, ok, byStatus, cache: byCache, slowestRoundMs: slowest });
}

console.log(JSON.stringify({ base, concurrency, rounds, routes: summary }, null, 2));

if (failures > 0) {
  console.error(`load check FAILED: ${failures} responses were 5xx or unreachable.`);
  process.exit(1);
}

if (requireHit) {
  const misses = summary.filter((entry) => !(entry.cache.HIT > 0));
  if (misses.length > 0) {
    console.error(
      `load check FAILED: no edge HIT on ${misses.map((entry) => entry.route).join(", ")} — the edge cache rule is not covering these routes.`,
    );
    process.exit(1);
  }
}

console.log("load check passed: zero 5xx under burst.");
