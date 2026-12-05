#!/usr/bin/env node
/**
 * Guard: the shared shell must stay static.
 *
 * A cookie or header read inside a layout opts every route under it into dynamic
 * rendering. That happened once (the nav session read in ce9f4c8e) and every
 * request started paying a full server render, which the Cloudflare Worker
 * answered with 1102 (resource limits) on the heavier pages.
 *
 * This script fails the build when the shell or any layout starts reading the
 * request again, or when a core public page is pinned to dynamic rendering.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const failures = [];

const DYNAMIC_MARKERS = [
  "cookies(",
  "headers(",
  "getNavSessionUser",
  "getVisitorLocale",
  "unstable_noStore",
  "unstable_cacheLife",
  "connection(",
];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (entry === "layout.tsx" || entry === "layout.ts") out.push(full);
  }
  return out;
}

const shellFiles = [
  "src/components/layout/site-shell.tsx",
  ...walk(join(root, "src/app")),
];

for (const file of shellFiles) {
  let source;
  try {
    source = readFileSync(join(root, file), "utf8");
  } catch {
    continue;
  }
  for (const marker of DYNAMIC_MARKERS) {
    if (source.includes(marker)) {
      failures.push(
        `${file}: uses "${marker}" — a layout or the shell that reads the request makes every page under it dynamic (SSR on each request → Worker 1102).`,
      );
    }
  }
}

// Core public routes must not pin themselves to dynamic rendering either.
const corePages = [
  "src/app/(ar)/page.tsx",
  "src/app/(ar)/mushaf/[page]/page.tsx",
  "src/app/(ar)/mushaf/page.tsx",
  "src/app/(ar)/lessons/page.tsx",
  "src/app/(ar)/quran/[surah]/page.tsx",
  "src/app/en/mushaf/[page]/page.tsx",
];

for (const file of corePages) {
  let source;
  try {
    source = readFileSync(join(root, file), "utf8");
  } catch {
    continue;
  }
  if (/export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/.test(source)) {
    failures.push(
      `${file}: exports dynamic = "force-dynamic" — the route renders on every request instead of being prerendered and served from the edge cache.`,
    );
  }
}

if (failures.length > 0) {
  console.error("static-shell guard failed:\n" + failures.map((line) => `  - ${line}`).join("\n"));
  console.error(
    "\nResolve it by resolving account state in the browser (AuthNavActions already does) and keeping request reads out of layouts.",
  );
  process.exit(1);
}

console.log(
  `static-shell guard passed: ${shellFiles.length} layout/shell files and ${corePages.length} core pages checked, no request reads, no forced dynamic rendering.`,
);
