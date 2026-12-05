import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import kvIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache";

// Prerendered pages and `fetch(..., { cache: "force-cache" })` results are kept
// in the KV namespace bound as NEXT_INC_CACHE_KV. Without it every request
// renders from scratch on the Worker: that is what made the heavier routes
// exceed the CPU limit (Cloudflare 1102, which visitors saw as a 503) and what
// kept the median response around half a second.
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
});
