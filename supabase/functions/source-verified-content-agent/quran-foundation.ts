export type QuranFoundationEnvironment = "prelive" | "production";

type FetchLike = typeof fetch;

type QuranFoundationClientOptions = {
  clientId: string;
  clientSecret: string;
  environment?: string;
  fetchImpl?: FetchLike;
  now?: () => number;
};

type CachedToken = {
  value: string;
  expiresAt: number;
};

const ENVIRONMENT_URLS = {
  prelive: {
    auth: "https://prelive-oauth2.quran.foundation",
    api: "https://apis-prelive.quran.foundation",
  },
  production: {
    auth: "https://oauth2.quran.foundation",
    api: "https://apis.quran.foundation",
  },
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getProviderErrorType(payload: unknown): string | null {
  if (!isRecord(payload)) return null;
  const value = payload.type ?? payload.error;
  return typeof value === "string" ? value : null;
}

/**
 * Server-only Quran Foundation Content API client.
 *
 * Client Credentials tokens are cached until 30 seconds before expiry. A
 * single in-flight promise prevents concurrent invocations from requesting
 * duplicate tokens. A 401 clears the cache and retries the content request
 * once, matching Quran Foundation's documented token lifecycle.
 */
export function createQuranFoundationClient(options: QuranFoundationClientOptions) {
  const environment = (options.environment ?? "prelive") as QuranFoundationEnvironment;
  const urls = ENVIRONMENT_URLS[environment];
  if (!urls) {
    throw new Error("QF_ENV must be 'prelive' or 'production'.");
  }
  if (!options.clientId || !options.clientSecret) {
    throw new Error("Quran Foundation credentials are not configured.");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now;
  let cachedToken: CachedToken | null = null;
  let inFlightToken: Promise<string> | null = null;

  async function requestToken(): Promise<string> {
    const basicCredentials = btoa(`${options.clientId}:${options.clientSecret}`);
    const scopes = ["content.quran.read", "content"];
    let lastStatus = 0;
    let lastErrorType: string | null = null;

    for (let index = 0; index < scopes.length; index += 1) {
      const response = await fetchImpl(`${urls.auth}/oauth2/token`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicCredentials}`,
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
        body: new URLSearchParams({
          grant_type: "client_credentials",
          scope: scopes[index],
        }).toString(),
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });

      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        lastStatus = response.status;
        lastErrorType = getProviderErrorType(payload);
        const invalidScope =
          response.status === 400 &&
          (lastErrorType === "invalid_scope" ||
            (isRecord(payload) &&
              typeof payload.message === "string" &&
              payload.message.toLowerCase().includes("invalid_scope")));
        if (index === 0 && invalidScope) continue;
        throw new Error(
          `Quran Foundation token request failed (HTTP ${response.status}${lastErrorType ? `, ${lastErrorType}` : ""}).`,
        );
      }

      if (
        !isRecord(payload) ||
        typeof payload.access_token !== "string" ||
        !payload.access_token ||
        typeof payload.expires_in !== "number" ||
        !Number.isFinite(payload.expires_in) ||
        payload.expires_in <= 0
      ) {
        throw new Error("Quran Foundation returned an invalid token response.");
      }

      cachedToken = {
        value: payload.access_token,
        expiresAt: now() + payload.expires_in * 1000,
      };
      return cachedToken.value;
    }

    throw new Error(
      `Quran Foundation token request failed (HTTP ${lastStatus}${lastErrorType ? `, ${lastErrorType}` : ""}).`,
    );
  }

  async function getAccessToken(): Promise<string> {
    if (cachedToken && now() < cachedToken.expiresAt - 30_000) {
      return cachedToken.value;
    }
    if (!inFlightToken) {
      inFlightToken = requestToken().finally(() => {
        inFlightToken = null;
      });
    }
    return inFlightToken;
  }

  async function fetchChapters(): Promise<unknown> {
    const url = `${urls.api}/content/api/v4/chapters`;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const token = await getAccessToken();
      const response = await fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "x-auth-token": token,
          "x-client-id": options.clientId,
        },
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });

      if (response.status === 401 && attempt === 0) {
        cachedToken = null;
        continue;
      }
      if (!response.ok) {
        throw new Error(`Quran Foundation chapters request failed (HTTP ${response.status}).`);
      }
      return await response.json();
    }
    throw new Error("Quran Foundation chapters request remained unauthorized after one retry.");
  }

  return { fetchChapters };
}
