import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { authorizeSchedulerBearer } from "../_shared/scheduler-auth.ts";
import { createQuranFoundationClient } from "./quran-foundation.ts";
import { getSourceAgentRunStatus, getSourceParserSkipReason, parseSourceItems } from "./parse-items.ts";

const PROJECT_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

if (!PROJECT_URL || !SERVICE_ROLE_KEY) {
  throw new Error("Missing Supabase Edge Function service credentials.");
}

const supabase = createClient(PROJECT_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

type Source = {
  id: string;
  name: string;
  base_url: string;
  fetch_url: string | null;
  api_key_secret_name: string | null;
  source_type: "quran" | "hadith" | "dua" | "tafsir" | "article";
  parser_key: string;
  pagination_page: number | null;
};

type ProcessResult = {
  fetched: number;
  queued: number;
  skipped: number;
  failed: number;
  reason?: string;
  nextPage?: number;
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

async function isAuthorized(request: Request): Promise<boolean> {
  return authorizeSchedulerBearer(
    request.headers.get("authorization"),
    async () => {
      const { data, error } = await supabase.rpc("get_push_scheduler_secret");
      return error ? null : data;
    },
  );
}

let quranFoundationClient: ReturnType<typeof createQuranFoundationClient> | null = null;
let quranFoundationClientKey = "";

function getQuranFoundationClient() {
  const clientId = Deno.env.get("QF_CLIENT_ID") ?? "";
  const clientSecret = Deno.env.get("QF_CLIENT_SECRET") ?? "";
  if (!clientId || !clientSecret) return null;

  const environment = Deno.env.get("QF_ENV") ?? "prelive";
  const clientKey = `${environment}:${clientId}`;
  if (!quranFoundationClient || quranFoundationClientKey !== clientKey) {
    quranFoundationClient = createQuranFoundationClient({
      clientId,
      clientSecret,
      environment,
    });
    quranFoundationClientKey = clientKey;
  }
  return quranFoundationClient;
}

async function handleQuranFoundationPreflight(request: Request): Promise<Response | null> {
  const body: unknown = await request.clone().json().catch(() => null);
  const mode =
    typeof body === "object" && body !== null && "mode" in body
      ? body.mode
      : null;
  if (mode !== "qf_preflight" && mode !== "qf_production_preflight") return null;

  // Both smoke routes are authenticated, environment-bound, and read-only.
  // The explicit mode prevents an accidental production call from being
  // mistaken for a Prelive test (or vice versa).
  const environment = Deno.env.get("QF_ENV") ?? "prelive";
  const expectedEnvironment = mode === "qf_preflight" ? "prelive" : "production";
  if (environment !== expectedEnvironment) {
    return json({ ok: false, error: "environment_mode_mismatch", expectedEnvironment }, 409);
  }

  const client = getQuranFoundationClient();
  if (!client) {
    return json({ ok: false, error: "missing_quran_foundation_credentials" }, 503);
  }

  try {
    const payload = await client.fetchChapters();
    const parsed = parseSourceItems(
      { parser_key: "quran_foundation_v4" },
      payload,
      new Date().toISOString(),
    );
    if (parsed.kind !== "items" || parsed.items.length === 0) {
      return json({ ok: false, error: "quran_foundation_parser_returned_no_chapters" }, 502);
    }

    return json({
      ok: true,
      environment: expectedEnvironment,
      chapterCount: parsed.items.length,
      sampleChapters: parsed.items.slice(0, 3).map(({ externalId, title }) => ({
        externalId,
        title,
      })),
      databaseWrites: 0,
    });
  } catch (error) {
    // Do not return provider response bodies, access tokens, or credentials.
    return json({
      ok: false,
      error: error instanceof Error ? error.message : "quran_foundation_preflight_failed",
    }, 502);
  }
}

function resolveFetchUrl(source: Source): string {
  if (!source.fetch_url) throw new Error("missing_fetch_url");
  const url = new URL(source.fetch_url);
  if (source.parser_key === "sunnah_api") {
    if (url.protocol !== "https:" || url.hostname !== "api.sunnah.com" || url.pathname !== "/v1/hadiths") {
      throw new Error("invalid_sunnah_api_endpoint");
    }
    url.searchParams.set("limit", "100");
    url.searchParams.set("page", String(Math.max(1, source.pagination_page ?? 1)));
  }
  return url.toString();
}

function readNextPage(parserKey: string, payload: unknown): number | undefined {
  if (parserKey !== "sunnah_api" || !payload || typeof payload !== "object") return undefined;
  const next = (payload as { next?: unknown }).next;
  if (next === null) return 1;
  if (typeof next === "number" && Number.isSafeInteger(next) && next >= 1 && next <= 1_000_000) {
    return next;
  }
  return undefined;
}

async function processSource(source: Source, now: string): Promise<ProcessResult> {
  const parserSkipReason = getSourceParserSkipReason(source);
  if (parserSkipReason) {
    return {
      fetched: 0,
      queued: 0,
      skipped: 1,
      failed: 0,
      reason: parserSkipReason,
    };
  }
  if (!source.fetch_url)
    return {
      fetched: 0,
      queued: 0,
      skipped: 1,
      failed: 0,
      reason: "missing_fetch_url",
    };

  let payload: unknown;
  if (source.parser_key === "quran_foundation_v4") {
    const client = getQuranFoundationClient();
    if (!client) {
      return {
        fetched: 0,
        queued: 0,
        skipped: 1,
        failed: 0,
        reason: "missing_quran_foundation_credentials",
      };
  let payload: unknown;
  let nextPage: number | undefined;
  if (source.parser_key === "quran_foundation_v4") {
    const client = getQuranFoundationClient();
    if (!client) {
      return {
        fetched: 0,
        queued: 0,
        skipped: 1,
        failed: 0,
        reason: "missing_quran_foundation_credentials",
      };
    }
    payload = await client.fetchChapters();
  } else {
    const headers = new Headers({ Accept: "application/json" });
    if (source.api_key_secret_name) {
      const key = Deno.env.get(source.api_key_secret_name);
      if (!key) {
        return {
          fetched: 0,
          queued: 0,
          skipped: 1,
          failed: 0,
          reason: "missing_source_secret",
        };
      }
      if (source.parser_key === "sunnah_api") {
        headers.set("X-API-Key", key);
      } else {
        headers.set("Authorization", `Bearer ${key}`);
      }
    }

    const response = await fetch(resolveFetchUrl(source), {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`${source.name} returned HTTP ${response.status}`);
    }
    payload = await response.json();
    nextPage = readNextPage(source.parser_key, payload);
  }
  const parseResult = parseSourceItems(source, payload, now);
  if (parseResult.kind === "skipped") {
    return {
      fetched: 0,
      queued: 0,
      skipped: 1,
      failed: 0,
      reason: parseResult.reason,
      ...(nextPage !== undefined ? { nextPage } : {}),
    };
  }
  const items = parseResult.items;
  let queued = 0;

  for (const item of items) {
    const contentHash = await sha256(
      `${source.id}:${item.externalId}:${item.sourceUrl}`
    );
    const { data: insertedRows, error } = await supabase
      .from("content_agent_queue")
      .upsert(
        {
          source_id: source.id,
          external_id: item.externalId,
          content_type: source.source_type,
          title: item.title,
          body: item.body,
          source_url: item.sourceUrl,
          source_retrieved_at: now,
          content_hash: contentHash,
          status: "pending",
          is_machine_generated: false,
          metadata: item.metadata,
          updated_at: now,
        },
        { onConflict: "source_id,external_id", ignoreDuplicates: true }
      )
      .select("id");
    if (error) throw error;
    queued += insertedRows?.length ?? 0;
  }

  return {
    fetched: items.length,
    queued,
    skipped: 0,
    failed: 0,
    ...(nextPage !== undefined ? { nextPage } : {}),
  };
}

function nextDailyRunAt(startedAt: string): string {
  const next = new Date(startedAt);
  next.setUTCHours(3, 0, 0, 0);
  if (next.getTime() <= Date.parse(startedAt)) {
    next.setUTCDate(next.getUTCDate() + 1);
  }
  return next.toISOString();
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );
  return [...new Uint8Array(digest)]
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async request => {
  if (request.method !== "POST")
    return json({ error: "Method not allowed" }, 405);
  if (!(await isAuthorized(request)))
    return json({ error: "Unauthorized" }, 401);

  const preflightResponse = await handleQuranFoundationPreflight(request);
  if (preflightResponse) return preflightResponse;

  const startedAt = new Date().toISOString();
  const { data: run, error: runError } = await supabase
    .from("content_agent_runs")
    .insert({ started_at: startedAt, status: "running" })
    .select("id")
    .single();
  if (runError) return json({ error: "Unable to create run record" }, 500);

  const summary = {
    fetched: 0,
    queued: 0,
    skipped: 0,
    failed: 0,
    sources: [] as Array<Record<string, unknown>>,
  };
  const { data: sources, error: sourceError } = await supabase
    .from("content_agent_sources")
    .select(
      "id,name,base_url,fetch_url,api_key_secret_name,source_type,parser_key,pagination_page"
    )
    .eq("enabled", true)
    .lte("next_run_at", startedAt)
    .limit(10);
  if (sourceError) {
    await supabase
      .from("content_agent_runs")
      .update({
        finished_at: new Date().toISOString(),
        status: "failed",
        failed_count: 1,
        details: { error: sourceError.message },
      })
      .eq("id", run.id);
    return json({ error: "Unable to load sources" }, 500);
  }

  for (const source of (sources ?? []) as Source[]) {
    try {
      const result = await processSource(source, startedAt);
      summary.fetched += result.fetched;
      summary.queued += result.queued;
      summary.skipped += result.skipped;
      summary.sources.push({ name: source.name, ...result });
      await supabase
        .from("content_agent_sources")
        .update({
          last_checked_at: startedAt,
          next_run_at: nextDailyRunAt(startedAt),
          ...(result.nextPage !== undefined ? { pagination_page: result.nextPage } : {}),
        })
        .eq("id", source.id);
    } catch (error) {
      summary.failed += 1;
      summary.sources.push({
        name: source.name,
        failed: 1,
        error: error instanceof Error ? error.message : "unknown error",
      });
      await supabase
        .from("content_agent_sources")
        .update({ last_checked_at: startedAt })
        .eq("id", source.id);
    }
  }

  const finalStatus = getSourceAgentRunStatus(summary);
  await supabase
    .from("content_agent_runs")
    .update({
      finished_at: new Date().toISOString(),
      status: finalStatus,
      fetched_count: summary.fetched,
      queued_count: summary.queued,
      skipped_count: summary.skipped,
      failed_count: summary.failed,
      details: summary,
    })
    .eq("id", run.id);
  return json({ ok: summary.failed === 0 && summary.skipped === 0, runId: run.id, ...summary });
});
