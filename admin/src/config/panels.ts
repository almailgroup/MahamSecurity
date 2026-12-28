/**
 * The four kinds of address the portal answers on (docs/company-web/00-plan.md §1):
 * - welcome: signed-out people (the welcome page with the single sign-in, forgot password);
 * - admin: ADMIN 1 and SUB_ADMIN 2, on the existing paths (`/en/dashboard`, `/en/companies`, …);
 * - company: COMPANY 3 and COMPANY_ROLE 4, under `/en/company/...`;
 * - site: SITE_MANAGEMENT 6, under `/en/site/...`.
 * With MAHAM_PANEL_ORIGINS each has its own origin; without it every panel works by its path on
 * one host (single-host mode, as on maham-admin.vercel.app).
 */

export const PANELS = ["welcome", "admin", "company", "site"] as const;

export type Panel = (typeof PANELS)[number];

/** The panels a signed-in account belongs to. */
export type AccountPanel = Exclude<Panel, "welcome">;

/** `welcome=https://…,admin=https://…,company=https://…,site=https://…`, origins without a slash at the end. */
export type PanelOrigins = Record<Panel, string>;

/** Path prefix of each panel's pages, after the language. */
export const PANEL_PREFIX: Record<AccountPanel, "" | `/${string}`> = {
  admin: "",
  company: "/company",
  site: "/site",
};

/** Account types (userType) by panel. Guards (5) and site supervisors (8) use the mobile app. */
export const PANEL_USER_TYPES: Record<AccountPanel, readonly number[]> = {
  admin: [1, 2],
  company: [3, 4],
  site: [6],
};

/** Types that only sign in on the Maham app: guards (5) and site supervisors (8). */
export const APP_ONLY_USER_TYPES: readonly number[] = [5, 8];

export function panelOfUserType(userType: number): AccountPanel | null {
  for (const panel of ["admin", "company", "site"] as const) {
    if (PANEL_USER_TYPES[panel].includes(userType)) return panel;
  }
  return null;
}

/** The panel's dashboard, without the language: `/dashboard`, `/company/dashboard`, `/site/dashboard`. */
export function dashboardPath(panel: AccountPanel): `/${string}` {
  return `${PANEL_PREFIX[panel]}/dashboard`;
}

/** Pages of the welcome panel (signed-out people). */
export const WELCOME_PATHS = ["/login", "/forgot-password"] as const;

export const isWelcomePath = (path: string) =>
  WELCOME_PATHS.some((base) => path === base || path.startsWith(`${base}/`));

const underPrefix = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * The panel a path (without the language) belongs to: `/company/...` company, `/site/...` site,
 * the sign-in pages welcome, anything else the Admin panel (its paths stay as they are).
 */
export function panelOfPath(path: string): Panel {
  if (underPrefix(path, PANEL_PREFIX.company)) return "company";
  if (underPrefix(path, PANEL_PREFIX.site)) return "site";
  if (isWelcomePath(path)) return "welcome";
  return "admin";
}

/** The old portal's sign-in pages (`/company/auth/login`, ...): bookmarks that open the new sign-in. */
export function isOldSignInPath(path: string): boolean {
  return /^\/(admin|company|site)\/auth\/login\/?$/.test(path);
}

export type ParsedOrigins = { origins: PanelOrigins | null; problem?: undefined } | { origins?: undefined; problem: string };

const isLocalHost = (host: string) => host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1";

/**
 * Reads MAHAM_PANEL_ORIGINS. Empty means single-host mode. Every panel must be named once with
 * an https origin (http only for localhost names, for tests), and no two panels may share one.
 */
export function parsePanelOrigins(value: string | undefined | null): ParsedOrigins {
  const text = (value ?? "").trim();
  if (!text) return { origins: null };
  const found: Partial<Record<Panel, string>> = {};
  for (const part of text.split(",")) {
    const entry = part.trim();
    if (!entry) continue;
    const equals = entry.indexOf("=");
    if (equals <= 0) return { problem: `"${entry}" is not name=https://address` };
    const name = entry.slice(0, equals).trim().toLowerCase();
    const address = entry.slice(equals + 1).trim();
    if (!(PANELS as readonly string[]).includes(name)) return { problem: `"${name}" is not one of ${PANELS.join(", ")}` };
    if (found[name as Panel]) return { problem: `${name} is listed twice` };
    let url: URL;
    try {
      url = new URL(address);
    } catch {
      return { problem: `${name} has no valid address` };
    }
    const secure = url.protocol === "https:" || (url.protocol === "http:" && isLocalHost(url.hostname));
    if (!secure) return { problem: `${name} must start with https://` };
    if ((url.pathname !== "/" && url.pathname !== "") || url.search || url.hash || url.username || url.password) {
      return { problem: `${name} must be an address only, without a path` };
    }
    found[name as Panel] = url.origin;
  }
  const missing = PANELS.filter((panel) => !found[panel]);
  if (missing.length > 0) return { problem: `${missing.join(", ")} missing` };
  const origins = found as PanelOrigins;
  const values = PANELS.map((panel) => origins[panel]);
  if (new Set(values).size !== values.length) return { problem: "two panels have the same address" };
  return { origins };
}

/** Hosts (`company.maham.solutions`) of the configured addresses, for Server Actions' allowed origins. */
export function panelHosts(origins: PanelOrigins | null): string[] {
  if (!origins) return [];
  return PANELS.map((panel) => new URL(origins[panel]).host);
}
