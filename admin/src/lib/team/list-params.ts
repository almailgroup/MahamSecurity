/**
 * Paged lists keep their filters in the address (`?search=ali&page=2`), so Back and refresh keep
 * them. Pure helpers shared by the sub admin, role and account delete request lists.
 */

/** Rows per page the person can choose; 10 is the old portal's default. */
export const PAGE_SIZES = [10, 25, 50] as const;
export const DEFAULT_PAGE_SIZE = 10;
/** Longer searches are cut: nobody types more, and the server builds a pattern from it. */
export const SEARCH_MAX = 100;

export type SearchParams = Record<string, string | string[] | undefined>;

/** The first value of a query parameter, or "". */
export function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export type ListParams = { page: number; limit: number; search: string };

export function readListParams(params: SearchParams): ListParams {
  const page = Number.parseInt(first(params.page), 10);
  const limit = Number.parseInt(first(params.limit), 10);
  return {
    page: Number.isFinite(page) && page > 0 && page < 100_000 ? page : 1,
    limit: (PAGE_SIZES as readonly number[]).includes(limit) ? limit : DEFAULT_PAGE_SIZE,
    search: cleanSearch(first(params.search)),
  };
}

/** Trimmed, inner spaces collapsed, at most SEARCH_MAX characters. */
export function cleanSearch(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX);
}

/**
 * `listHref("/en/roles", { search: "ops", page: 1, limit: 10 })` → `/en/roles?search=ops`.
 * Empty values, page 1 and the default page size are left out so addresses stay short.
 */
export function listHref(base: string, values: Record<string, string | number | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === "") continue;
    if (key === "page" && Number(value) === 1) continue;
    if (key === "limit" && Number(value) === DEFAULT_PAGE_SIZE) continue;
    query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `${base}?${text}` : base;
}

export type PageMeta = { total: number; page: number; limit: number };

/** The backend's paging `meta` ({ total, page, limit }), with safe fallbacks. */
export function readMeta(meta: unknown, fallback: { page: number; limit: number }, rows: number): PageMeta {
  const record = (typeof meta === "object" && meta !== null ? meta : {}) as Record<string, unknown>;
  const number = (value: unknown, otherwise: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : otherwise;
  };
  const total = number(record.total, rows);
  const limit = number(record.limit, fallback.limit) || fallback.limit;
  return { total, page: number(record.page, fallback.page) || fallback.page, limit };
}

export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, limit)));
}

/**
 * Where a "Back" or "Cancel" goes after an edit: the list with its filters, or a details page.
 * Only addresses inside `base` (no other site, no other area) are accepted; anything else gives `base`.
 */
export function safeReturnPath(from: string | null | undefined, base: `/${string}`): string {
  if (!from || !from.startsWith(base)) return base;
  const rest = from.slice(base.length);
  if (rest && !/^[/?]/.test(rest)) return base;
  if (/[\\\s]|\/\/|:/.test(from) || from.length > 300) return base;
  return from;
}

/** A mongo id as the backend uses (24 hex characters). */
export function isObjectId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
}

/**
 * The backend builds a regular expression from the search text without escaping it, so "+965" or
 * "(" would fail there with a server error. Escaped, the text is matched as typed.
 */
export function searchPattern(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
