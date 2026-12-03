import type { Metadata } from "next";
import { localizePath } from "@/lib/i18n/paths";
import { setRequestLocale } from "@/lib/i18n/locale-slot";

/**
 * English-tree metadata helpers.
 *
 * Every English page is a thin mirror of its Arabic page: the Arabic page already
 * renders English copy because `getRequestLocale()` resolves the locale from the
 * request path, so the mirror only has to correct the canonical URL and declare the
 * hreflang pair. Arabic pages and their canonicals are never touched.
 */

export type RouteModule = {
  // Any extra properties a page module exposes are irrelevant here; the index
  // signature keeps page modules with neither export assignable.
  [key: string]: unknown;
  generateMetadata?: (...args: never[]) => Metadata | Promise<Metadata>;
  metadata?: Metadata;
};

export type RouteProps = {
  params?: Promise<Record<string, string | string[]>>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** Turn a canonical value (relative path or absolute URL) into a bare path. */
function canonicalToPath(canonical: unknown): string | null {
  if (typeof canonical !== "string" || !canonical.trim()) return null;
  const value = canonical.trim();
  if (value.startsWith("/")) return value.split("?")[0]?.split("#")[0] ?? value;
  try {
    return new URL(value).pathname;
  } catch {
    return null;
  }
}

/**
 * Keep everything the Arabic page declared, but point canonical at the English
 * path and declare both locales plus x-default.
 */
export function withEnglishCanonical(base: Metadata, fallbackPath: string): Metadata {
  const arabicPath = canonicalToPath(base.alternates?.canonical) ?? fallbackPath;
  const englishPath = localizePath(arabicPath, "en");

  return {
    ...base,
    alternates: {
      ...base.alternates,
      canonical: englishPath,
      languages: {
        ...(base.alternates?.languages ?? {}),
        ar: arabicPath,
        en: englishPath,
        "x-default": arabicPath,
      },
    },
  };
}

/**
 * Build the English page's generateMetadata from the Arabic page module, so the
 * English tree inherits titles, descriptions, open graph and robots rules and only
 * rewrites the canonical/hreflang pair.
 */
export function englishRouteMetadata(routeModule: RouteModule, fallbackPath: string) {
  return async function generateMetadata(props: RouteProps): Promise<Metadata> {
    setRequestLocale("en");
    const generate = routeModule.generateMetadata as
      | ((props: RouteProps) => Metadata | Promise<Metadata>)
      | undefined;
    const base = typeof generate === "function" ? await generate(props) : (routeModule.metadata ?? {});
    return withEnglishCanonical(base, fallbackPath);
  };
}

/**
 * Wrap an Arabic page so it renders English. The locale comes from the URL tree,
 * not from headers or cookies, which keeps the English page cacheable.
 */
export function withEnglishLocale<Props, Result>(Page: (props: Props) => Result) {
  return function EnglishPage(props: Props): Result {
    setRequestLocale("en");
    return Page(props);
  };
}
