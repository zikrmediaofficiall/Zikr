import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Defaults only: the app reads Supabase at request time, so nothing here needs
// an incremental cache binding yet. Add one when ISR pages start to matter.
export default defineCloudflareConfig();
