/**
 * Paged lists keep their filters in the address (`?search=noor&status=active&page=2`), so Back,
 * refresh and shared links keep them. Pure helpers for the company, package and drill-down lists.
 */

export const PAGE_SIZES = [10, 25, 50] as const;
export const DEFAULT_PAGE_SIZE = 10;
/** Longer searches are cut: nobody types more, and the server builds a pattern from it. */
export const SEARCH_MAX = 100;

export type SearchParams = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Trimmed, inner spaces collapsed, at most SEARCH_MAX characters. */
export function cleanSearch(value: string): string {
  return value.replace(/\s+/g, " ").trim().slice(0, SEARCH_MAX);
}

/**
 * The backend turns `search` into a regular expression without escaping it (Fact 14), so `+965`
 * or `Al (Kuwait)` would break or widen the search. Escaped, the server matches the text itself.
 */
export function escapeSearch(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type StatusFilter = "" | "active" | "off";

/** `isActive` for the server: 1 on, 2 off (Fact 12). */
export function statusQuery(status: StatusFilter): 1 | 2 | undefined {
  return status === "active" ? 1 : status === "off" ? 2 : undefined;
}

export function readStatus(value: string): StatusFilter {
  return value === "active" || value === "off" ? value : "";
}

export type ListState = {
  search: string;
  status: StatusFilter;
  page: number;
  limit: number;
};

export function readPage(value: string): number {
  const page = Number.parseInt(value, 10);
  return Number.isFinite(page) && page > 0 && page < 100_000 ? page : 1;
}

export function readLimit(value: string): number {
  const limit = Number.parseInt(value, 10);
  return (PAGE_SIZES as readonly number[]).includes(limit) ? limit : DEFAULT_PAGE_SIZE;
}

export function readListState(params: SearchParams): ListState {
  return {
    search: cleanSearch(firstParam(params.search)),
    status: readStatus(firstParam(params.status)),
    page: readPage(firstParam(params.page)),
    limit: readLimit(firstParam(params.limit)),
  };
}

/**
 * `listHref("/en/companies", { search: "noor", page: 1 })` → `/en/companies?search=noor`.
 * Empty values, page 1 and the default page size are left out so addresses stay short.
 */
export function listHref(base: string, values: Record<string, string | number | boolean | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    if (key === "page" && Number(value) === 1) continue;
    if (key === "limit" && Number(value) === DEFAULT_PAGE_SIZE) continue;
    query.set(key, value === true ? "1" : String(value));
  }
  const text = query.toString();
  return text ? `${base}?${text}` : base;
}

export type PageMeta = { total: number; page: number; limit: number };

/** The backend's paging `meta` ({ total, page, limit }), with safe fallbacks when it is missing. */
export function readMeta(meta: unknown, fallback: { page: number; limit: number }, rows: number): PageMeta {
  const record = (typeof meta === "object" && meta !== null ? meta : {}) as Record<string, unknown>;
  const number = (value: unknown, otherwise: number) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : otherwise;
  };
  const total = number(record.total, rows);
  return {
    total,
    page: number(record.page, fallback.page) || fallback.page,
    limit: number(record.limit, fallback.limit) || fallback.limit,
  };
}

export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, limit)));
}

/** A mongo id as the backend uses (24 hex characters). */
export function isObjectId(value: unknown): value is string {
  return typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
}

/**
 * Where Cancel and "after saving" go: an address inside `base` (the list with its filters, or a
 * company page). Anything else, including other sites and odd characters, gives `base`.
 */
export function safeReturnPath(from: string | null | undefined, base: string): string {
  if (!from || !from.startsWith(base)) return base;
  const rest = from.slice(base.length);
  if (rest && !/^[/?]/.test(rest)) return base;
  if (/[\\\s]|\/\/|:/.test(from) || from.length > 400) return base;
  return from;
}
