// Deliberately maintained when canonical platform route files are added or retired.
// 237 pages = the 156 Arabic-tree routes plus their 81 generated English mirrors under /en.
// The two added are the shared section landing, /sections/[group] and its English mirror.
// Both route discovery and project-integrity checks import this single source of truth.
export const EXPECTED_PLATFORM_PAGES = 237;
// 84 Next.js route handlers are present after adding the guarded video clips endpoint.
export const EXPECTED_PLATFORM_APIS = 86;

/**
 * Route inventory drift is a verification failure, not a warning. A new or
 * retired App Router endpoint must update this baseline deliberately.
 */
export function isPlatformRouteInventoryValid(pageCount, apiCount) {
  return (
    Number.isInteger(pageCount) &&
    Number.isInteger(apiCount) &&
    pageCount === EXPECTED_PLATFORM_PAGES &&
    apiCount === EXPECTED_PLATFORM_APIS
  );
}
