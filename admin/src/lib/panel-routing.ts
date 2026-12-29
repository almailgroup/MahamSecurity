import { isLocale, stripLocale } from "@/i18n/config";
import {
  dashboardPath,
  PANEL_PREFIX,
  PANELS,
  panelOfPath,
  type AccountPanel,
  type Panel,
  type PanelOrigins,
} from "@/config/panels";
import { oldPortalTarget } from "@/lib/public/old-portal";
import { isPublicPath } from "@/lib/public/paths";

/** The header Hostinger's nginx adds when it forwards `maham.solutions` to Vercel. */
export const SITE_HEADER = "x-maham-site";

export type PanelMode = "single-host" | "address";

export type Address = {
  mode: PanelMode;
  /** The panel this address is for; null in single-host mode. */
  panel: Panel | null;
};

/**
 * A request's address: its host matches one of the configured origins, or it carries
 * `X-Maham-Site: welcome` (the welcome panel). Anything else is single-host mode, where every panel
 * works by its path on that host (maham-admin.vercel.app, previews, localhost).
 */
export function resolveAddress(host: string | null | undefined, siteHeader: string | null | undefined, origins: PanelOrigins | null): Address {
  if (!origins) return { mode: "single-host", panel: null };
  if ((siteHeader ?? "").trim().toLowerCase() === "welcome") return { mode: "address", panel: "welcome" };
  const wanted = (host ?? "").trim().toLowerCase();
  if (wanted) {
    for (const panel of PANELS) {
      if (new URL(origins[panel]).host === wanted) return { mode: "address", panel };
    }
  }
  return { mode: "single-host", panel: null };
}

/**
 * What the proxy does with a page request. There are no rewrites on purpose: Next.js forwards
 * Server Actions posted to a rewritten path without the original Host, and puts next.config's
 * headers back on rewritten pages. A bare path on a panel's address therefore opens the panel's
 * prefixed page with a redirect (`/en/dashboard` → `/en/company/dashboard`).
 */
export type ProxyRoute =
  | { kind: "next" }
  /** `location` is a path on this host or a full address on another one. */
  | { kind: "redirect"; location: string };

export type Resolution = Address & {
  /** The panel the requested page belongs to. */
  pagePanel: Panel;
  route: ProxyRoute;
};

const next: ProxyRoute = { kind: "next" };
const redirect = (location: string): ProxyRoute => ({ kind: "redirect", location });

/**
 * One request (host, X-Maham-Site, path with its language) → its panel, mode and route. Pure, so it
 * is unit-tested; `src/proxy.ts` applies it before the session checks.
 */
export function resolvePanel({
  host,
  siteHeader,
  pathname,
  search = "",
  origins,
}: {
  host: string | null | undefined;
  siteHeader: string | null | undefined;
  /** With the language: `/en/company/dashboard`. */
  pathname: string;
  search?: string;
  origins: PanelOrigins | null;
}): Resolution {
  const address = resolveAddress(host, siteHeader, origins);
  const lang = pathname.split("/")[1] ?? "en";
  const path = stripLocale(pathname);
  const pagePanel = panelOfPath(path);

  // The legal pages and the visitor pass open on every address, signed in or not (C8a).
  if (isPublicPath(path)) return { ...address, pagePanel: "welcome", route: next };

  // Old portal addresses open their new page (`lib/public/old-portal.ts`): `/en/company/auth/login`
  // the one sign-in, `/en/company/guard/list` the Employees page, on that page's own address.
  const old = isLocale(lang) ? oldPortalTarget(path, search) : null;
  if (old) {
    const target = panelOfPath(old.split("?")[0] ?? old);
    const location = `/${lang}${old}`;
    const elsewhere = address.mode === "address" && origins && address.panel !== target;
    return { ...address, pagePanel: target, route: redirect(elsewhere ? `${origins[target]}${location}` : location) };
  }

  if (address.mode === "single-host" || !origins || !address.panel) return { ...address, pagePanel, route: next };
  const here = address.panel;

  if (here === "welcome") {
    // The welcome address has the welcome page (the sign-in) and forgot password; nothing else.
    // `/en` is the welcome page too: a redirect, so the page keeps the proxy's CSP for the handoff form.
    if (path === "/") return { ...address, pagePanel: "welcome", route: redirect(`/${lang}/login${search}`) };
    if (pagePanel === "welcome") return { ...address, pagePanel, route: next };
    // A panel's page (an old bookmark on maham.solutions, `/en/company/dashboard`): that panel's
    // address, which asks signed-out people to sign in and then comes back (C8a).
    return { ...address, pagePanel, route: redirect(`${origins[pagePanel]}${pathname}${search}`) };
  }

  // A panel's own address.
  if (pagePanel === "welcome") return { ...address, pagePanel, route: redirect(`${origins.welcome}${pathname}${search}`) };
  if (pagePanel === here) return { ...address, pagePanel, route: next };
  if (here !== "admin" && pagePanel === "admin") {
    const own = here as AccountPanel;
    const target = path === "/" ? dashboardPath(own) : `${PANEL_PREFIX[own]}${path}`;
    return { ...address, pagePanel: own, route: redirect(`/${lang}${target}${path === "/" ? "" : search}`) };
  }
  // Another panel's page: that panel's own address.
  return { ...address, pagePanel, route: redirect(`${origins[pagePanel]}${pathname}${search}`) };
}

/** True when a `next` path (already checked by `safeNextPath`) is a page of `panel`. */
export function isNextForPanel(nextPath: string | null | undefined, panel: AccountPanel): boolean {
  if (!nextPath) return false;
  const pathname = nextPath.split(/[?#]/)[0] ?? "";
  return panelOfPath(stripLocale(pathname)) === panel;
}
