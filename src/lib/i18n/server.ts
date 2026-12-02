import "server-only";

import { cookies, headers } from "next/headers";
import { isEnglishPath } from "@/lib/i18n/paths";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  getLocaleDirection,
  isLocale,
  localeMeta,
  type Locale,
} from "@/lib/i18n";

/**
 * Resolve the request locale.
 *
 * The URL wins: a request under /en renders English, so each locale has one
 * stable, cacheable rendering that does not depend on a per-visitor cookie.
 * The cookie remains as a fallback for paths that cannot carry a locale yet
 * (Arabic tree until the English mirror covers a route, plus non-page routes).
 */
export async function getRequestLocale(): Promise<Locale> {
  const headerStore = await headers();
  const pathname = headerStore.get("x-zikr-pathname");
  if (isEnglishPath(pathname)) return "en";

  const cookieStore = await cookies();
  const value = cookieStore.get(LOCALE_COOKIE)?.value ?? null;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getRequestLocaleContext() {
  const locale = await getRequestLocale();
  return {
    locale,
    dir: getLocaleDirection(locale),
    lang: localeMeta[locale].lang,
    htmlLocale: localeMeta[locale].htmlLocale,
  };
}
