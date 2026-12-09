import { NextResponse, type NextRequest } from "next/server";

import { isLocale, LOCALE_COOKIE, matchLocale } from "@/i18n/config";

/**
 * Every address starts with a language: `/en/...` or `/ar/...`.
 * Without one, send the person to the language they chose before (cookie), or the one their
 * browser asks for (Accept-Language), falling back to English.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isLocale(pathname.split("/")[1])) return NextResponse.next();

  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = isLocale(saved) ? saved : matchLocale(request.headers.get("accept-language"));
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Skip Next.js internals, API routes and files with an extension (images, icons, robots.txt).
  matcher: ["/((?!_next/|api/|.*\\..*).*)"],
};
