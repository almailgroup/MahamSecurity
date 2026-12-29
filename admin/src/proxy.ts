import { NextResponse, type NextRequest } from "next/server";

import { dashboardPath, isWelcomePath, PANELS, panelOfUserType, type PanelOrigins } from "@/config/panels";
import { contentSecurityPolicy } from "@/config/security-headers";
import { isLocale, LOCALE_COOKIE, matchLocale, stripLocale, type Locale } from "@/i18n/config";
import { needsRefresh } from "@/lib/jwt";
import { safeNextPath } from "@/lib/next-path";
import { isNextForPanel, resolvePanel, SITE_HEADER, type Resolution } from "@/lib/panel-routing";
import { isPublicPath, languageRoute, TEXT_LANG_PARAM } from "@/lib/public/paths";
import { LANG_HEADER, PATH_HEADER } from "@/server/request";
import { refreshTokens, withTokens } from "@/server/session/refresh";
import { COOKIES, cookieOptions, sealSession, sessionMaxAge, unsealSession } from "@/server/session/session";
import type { SessionData } from "@/server/session/types";
import { getPanelSettings, getServerSettings } from "@/server/settings";

/**
 * The entry point of every page and Server Action request:
 * 1. Every address starts with a language (`/en/...`, `/ar/...`); without one, the person goes to
 *    the language they chose before (cookie) or the one their browser asks for.
 * 2. The panel: with MAHAM_PANEL_ORIGINS each panel has its own address and its pages open only
 *    there (`resolvePanel`); without it every panel works by its path on this host.
 * 3. Signed-out people go to sign-in (and come back afterwards); signed-in people skip sign-in and
 *    stay in their own panel (Admin 1–2, Company 3–4, Site 6). The public pages (legal pages,
 *    visitor pass: `lib/public/paths.ts`) open for everyone on every address.
 * 4. An access token that ends within 2 minutes is renewed here, once, before the page and its
 *    parallel backend calls run, so they never race each other into a sign-out.
 * Page access by role is checked in each page (`requireAccess`), not here.
 */

let reportedOrigins = false;

function readPanelOrigins(): PanelOrigins | null {
  try {
    return getPanelSettings().panelOrigins;
  } catch (error) {
    if (!reportedOrigins) console.error(`[maham-proxy] ${(error as Error).message}`);
    reportedOrigins = true;
    return null;
  }
}

/** A full address: the configured origin of this address's panel, or this request's own host. */
function absolute(request: NextRequest, where: Resolution, origins: PanelOrigins | null, location: string): URL {
  if (/^https?:\/\//.test(location)) return new URL(location);
  if (where.mode === "address" && where.panel && origins) return new URL(location, origins[where.panel]);
  return new URL(location, request.nextUrl);
}

function withLocale(request: NextRequest, base: URL): NextResponse {
  const { pathname, search } = request.nextUrl;
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : matchLocale(request.headers.get("accept-language"));
  return NextResponse.redirect(new URL(`/${locale}${pathname === "/" ? "" : pathname}${search}`, base));
}

function signInLocation(request: NextRequest, lang: Locale, reason?: "ended"): string {
  const query = new URLSearchParams();
  if (reason) query.set("reason", reason);
  const here = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  // `/en` itself is the welcome page: nothing to come back to.
  if (stripLocale(request.nextUrl.pathname) !== "/" && safeNextPath(here)) query.set("next", here);
  const text = query.toString();
  return `/${lang}/login${text ? `?${text}` : ""}`;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const origins = readPanelOrigins();
  const where = resolvePanel({
    host: request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    siteHeader: request.headers.get(SITE_HEADER),
    pathname,
    search,
    origins,
  });
  const lang = pathname.split("/")[1];
  if (!isLocale(lang)) {
    // Public pages without a language open in English; Hindi and Urdu legal texts keep their address.
    const route = languageRoute(pathname, search);
    if (route?.kind === "rewrite") {
      const headers = new Headers(request.headers);
      headers.set(PATH_HEADER, `${pathname}${search}`);
      headers.set(LANG_HEADER, route.pathname.split("/")[1] ?? "en");
      const url = request.nextUrl.clone();
      url.pathname = route.pathname;
      url.searchParams.set(TEXT_LANG_PARAM, route.textLang);
      return NextResponse.rewrite(url, { request: { headers } });
    }
    if (route) return NextResponse.redirect(absolute(request, where, origins, route.location));
    return withLocale(request, absolute(request, where, origins, "/"));
  }

  // Server Actions (POST) are never redirected here: they answer "signed out" themselves.
  const isPage = request.method === "GET" || request.method === "HEAD";
  const go = (location: string) => NextResponse.redirect(absolute(request, where, origins, location));
  if (isPage && where.route.kind === "redirect") return go(where.route.location);

  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, `${pathname}${search}`);
  headers.set(LANG_HEADER, lang);
  const pass = () => {
    const response = NextResponse.next({ request: { headers } });
    // The welcome sign-in posts the handoff form to a panel's address (set here, as origins are runtime settings).
    if (origins) response.headers.set("Content-Security-Policy", contentSecurityPolicy(PANELS.map((panel) => origins[panel])));
    return response;
  };

  let secret: string;
  try {
    secret = getServerSettings().sessionSecret;
  } catch {
    // Not configured: pages show a clear error; nobody can be signed in.
    return pass();
  }

  // The welcome address keeps no session: it only signs people in and hands them to their panel.
  const onWelcome = where.mode === "address" && where.panel === "welcome";
  const sealed = onWelcome ? undefined : request.cookies.get(COOKIES.session)?.value;
  let session: SessionData | null = sealed ? await unsealSession(sealed, secret) : null;
  // A session belongs to one panel; on another panel's address it is not valid (it never should be).
  const ownPanel = (data: SessionData | null) => (data ? panelOfUserType(data.user.userType) : null);
  if (session && (!ownPanel(session) || (where.mode === "address" && ownPanel(session) !== where.panel))) {
    session = null;
  }
  let renewed: string | null = null;
  let ended = false;

  if (session && needsRefresh(session.accessToken)) {
    const result = await refreshTokens(session.refreshToken, lang);
    if (result.ok) {
      session = withTokens(session, result);
      renewed = await sealSession(session, secret);
    } else if (result.outcome === "ended") {
      session = null;
      ended = true;
    }
    // "try-later": keep the old token; the backend call retries once after a 401.
  }

  const path = stripLocale(pathname);
  const own = ownPanel(session);
  const isPublic = isPublicPath(path);
  let response: NextResponse;
  if (isPublic) {
    response = pass();
  } else if (isPage && !session && !isWelcomePath(path)) {
    const signIn = signInLocation(request, lang, ended ? "ended" : undefined);
    response = where.mode === "address" && origins ? NextResponse.redirect(new URL(signIn, origins.welcome)) : go(signIn);
  } else if (isPage && session && own && isWelcomePath(path)) {
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    response = go(isNextForPanel(next, own) && next ? next : `/${lang}${dashboardPath(own)}`);
  } else if (isPage && session && own && where.pagePanel !== own) {
    // Single-host mode: another panel's page opens this account's own Dashboard.
    response = go(`/${lang}${dashboardPath(own)}`);
  } else {
    response = pass();
  }

  if (renewed && session) {
    // Set on the response; Next.js also hands it to this request's render and Server Action.
    response.cookies.set(COOKIES.session, renewed, cookieOptions(sessionMaxAge(session)));
  } else if (sealed && !session) {
    response.cookies.set(COOKIES.session, "", { ...cookieOptions(1), maxAge: 0 });
  }
  return response;
}

export const config = {
  // Skip Next.js internals, API routes and files with an extension (images, icons, robots.txt).
  matcher: ["/((?!_next/|api/|.*\\..*).*)"],
};
