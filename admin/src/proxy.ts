import { NextResponse, type NextRequest } from "next/server";

import { isLocale, LOCALE_COOKIE, matchLocale, stripLocale, type Locale } from "@/i18n/config";
import { needsRefresh } from "@/lib/jwt";
import { safeNextPath } from "@/lib/next-path";
import { LANG_HEADER, PATH_HEADER } from "@/server/request";
import { refreshTokens, withTokens } from "@/server/session/refresh";
import { COOKIES, cookieOptions, sealSession, sessionMaxAge, unsealSession } from "@/server/session/session";
import type { SessionData } from "@/server/session/types";
import { getServerSettings } from "@/server/settings";

/**
 * The entry point of every page and Server Action request:
 * 1. Every address starts with a language (`/en/...`, `/ar/...`); without one, the person goes to
 *    the language they chose before (cookie) or the one their browser asks for.
 * 2. Signed-out people go to sign-in (and come back afterwards); signed-in people skip sign-in.
 * 3. An access token that ends within 2 minutes is renewed here, once, before the page and its
 *    parallel backend calls run, so they never race each other into a sign-out.
 * Page access by role is checked in each page (`requireAccess`), not here.
 */

/** Pages for signed-out people. */
const PUBLIC_PATHS = ["/login", "/forgot-password"];

const isPublic = (path: string) => PUBLIC_PATHS.some((base) => path === base || path.startsWith(`${base}/`));

function withLocale(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : matchLocale(request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

function signInUrl(request: NextRequest, lang: Locale, reason?: "ended"): URL {
  const url = new URL(`/${lang}/login`, request.nextUrl);
  if (reason) url.searchParams.set("reason", reason);
  const here = `${request.nextUrl.pathname}${request.nextUrl.search}`;
  if (safeNextPath(here)) url.searchParams.set("next", here);
  return url;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const lang = pathname.split("/")[1];
  if (!isLocale(lang)) return withLocale(request);

  const headers = new Headers(request.headers);
  headers.set(PATH_HEADER, `${pathname}${search}`);
  headers.set(LANG_HEADER, lang);
  const pass = () => NextResponse.next({ request: { headers } });

  let secret: string;
  try {
    secret = getServerSettings().sessionSecret;
  } catch {
    // Not configured: pages show a clear error; nobody can be signed in.
    return pass();
  }

  const sealed = request.cookies.get(COOKIES.session)?.value;
  let session: SessionData | null = sealed ? await unsealSession(sealed, secret) : null;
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

  // Server Actions (POST) are never redirected here: they answer "signed out" themselves.
  const isPage = request.method === "GET" || request.method === "HEAD";
  const path = stripLocale(pathname);
  let response: NextResponse;
  if (isPage && !session && !isPublic(path)) {
    response = NextResponse.redirect(signInUrl(request, lang, ended ? "ended" : undefined));
  } else if (isPage && session && isPublic(path)) {
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    response = NextResponse.redirect(new URL(next ?? `/${lang}/dashboard`, request.nextUrl));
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
