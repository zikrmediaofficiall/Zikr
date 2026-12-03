import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(path, "utf8");

const guard = read("public/loading-guard.js");
const { existsSync } = await import("node:fs");
const loading = existsSync("src/app/(ar)/loading.tsx") ? read("src/app/(ar)/loading.tsx") : "";
const rootDocument = read("src/components/layout/root-document.tsx");
const serviceWorker = read("public/sw.js");
const offlinePack = read("src/lib/offline-pack.ts");

assert.ok(guard.includes("[data-route-fallback]"), "the guard must look for the fallback marker");
assert.ok(guard.includes("sessionStorage"), "the guard must remember that it already reloaded");
assert.ok(guard.includes("location.reload"), "the guard must reload the page");
assert.ok(guard.includes("data-route-fallback-retry"), "the guard must render a retry control");

assert.ok(guard.includes("main"), "the guard must also recognise an unmarked loading shell");
// The guard must be able to finish a streamed swap on its own: if React's inline
// script never runs, the content stays in a hidden segment and the page shows the
// fallback forever.
assert.ok(
  guard.includes('template[id^="B:"]'),
  "the guard must find streamed Suspense boundaries",
);
assert.ok(
  guard.includes("resolveSegments"),
  "the guard must resolve streamed content itself instead of waiting for the swap script",
);
// The root route must not sit behind a Suspense boundary at all: a streamed document
// whose content segment never arrives is exactly the state the user reported.
assert.ok(!loading.includes("export default"), "the root route must not ship a loading boundary");

assert.ok(
  rootDocument.includes("/loading-guard.js"),
  "the root document must load the guard so it runs even when hydration never completes",
);

assert.ok(serviceWorker.includes('url.searchParams.has("_rsc")'), "the service worker must bypass the cache for RSC payloads");
assert.ok(serviceWorker.includes('request.headers.get("RSC")'), "the service worker must recognise the RSC header");

const swCache = serviceWorker.match(/const CACHE_NAME = "([^"]+)"/)?.[1];
assert.ok(swCache, "the service worker must declare its cache name");
assert.ok(
  offlinePack.includes(`const OFFLINE_CACHE_NAME = "${swCache}"`),
  "the offline pack cache name must match the service worker cache",
);

console.log("Route fallback guard contract passed: marker, reload guard, retry, and RSC cache bypass.");

// The production CSP uses 'strict-dynamic', so a script tag without a nonce is
// blocked unless its hash is in script-src. The guard must stay authorised by the
// hash of the file actually shipped, and the tag must carry integrity.
const { createHash } = await import("node:crypto");
const { ROUTE_FALLBACK_GUARD_SHA256 } = await import("../../src/lib/route-fallback-guard-hash");
const actualHash = `sha256-${createHash("sha256").update(readFileSync("public/loading-guard.js")).digest("base64")}`;
assert.equal(
  ROUTE_FALLBACK_GUARD_SHA256,
  actualHash,
  "run scripts/generate-route-fallback-guard-hash.mjs after changing public/loading-guard.js",
);
const csp = read("src/lib/csp.ts");
assert.ok(csp.includes("ROUTE_FALLBACK_GUARD_SHA256"), "the CSP must include the guard hash");
assert.ok(
  /<script[\s\S]{0,200}integrity=\{ROUTE_FALLBACK_GUARD_SHA256\}/.test(rootDocument),
  "the guard script tag must carry the matching integrity hash",
);
assert.ok(guard.includes("routeFallbackGuard"), "the guard must mark the document when it runs");
