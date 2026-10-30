/** Query key for Employees / Site Supervisors list tabs. */
export const WORKFORCE_QUERY_KEY = "workforce";

export type StandardWorkforceTab = "employee" | "siteSupervisor";

const STANDARD_TABS: readonly StandardWorkforceTab[] = ["employee", "siteSupervisor"];

type SearchParamsLike = { toString(): string } | null | undefined;

type RouterReplaceLike = {
    replace: (href: string, options?: { scroll?: boolean }) => void;
};

/** Returns a valid tab from the URL, or null if missing/invalid. */
export function parseWorkforceTab(
    value: string | null | undefined,
    allowed: readonly string[] = STANDARD_TABS
): string | null {
    const trimmed = value?.trim();
    if (!trimmed) return null;
    return allowed.includes(trimmed) ? trimmed : null;
}

/** Set or remove a query param on the current URL without scrolling. */
export function syncQueryParam(
    router: RouterReplaceLike,
    searchParams: SearchParamsLike,
    key: string,
    value: string | null
): void {
    const next = new URLSearchParams(searchParams?.toString() || "");
    if (value == null || value === "") {
        if (!next.has(key)) return;
        next.delete(key);
    } else {
        if (next.get(key) === value) return;
        next.set(key, value);
    }
    const qs = next.toString();
    router.replace(qs ? `?${qs}` : "?", { scroll: false });
}

/** Writes `workforce` into the current URL without scrolling (keeps tab on browser/app back). */
export function syncWorkforceToUrl(
    router: RouterReplaceLike,
    searchParams: SearchParamsLike,
    workforce: string
): void {
    syncQueryParam(router, searchParams, WORKFORCE_QUERY_KEY, workforce);
}

/** Appends or replaces `workforce` on a relative path (may already include `?…`). */
export function withWorkforceQuery(path: string, workforce: string | null | undefined): string {
    if (!workforce) return path;
    const qIndex = path.indexOf("?");
    const base = qIndex >= 0 ? path.slice(0, qIndex) : path;
    const params = new URLSearchParams(qIndex >= 0 ? path.slice(qIndex + 1) : "");
    params.set(WORKFORCE_QUERY_KEY, workforce);
    return `${base}?${params.toString()}`;
}

/** List path for detail “back” when history is unavailable. */
export function listPathWithWorkforce(
    listPath: string,
    workforce: string | null | undefined
): string {
    return withWorkforceQuery(listPath, workforce);
}
