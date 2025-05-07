import { NextRequest, NextResponse } from 'next/server';

// List of supported languages
const languages = ['en', 'de'];
const defaultLanguage = 'en';

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Check if pathname already has a locale
  const matchResult = pathname.match(/^\/([a-z]{2})(\/|$)/);
  const hasLanguage = matchResult !== null;
  const lng = hasLanguage ? matchResult[1] : defaultLanguage;

  // Get the path without the language prefix
  const path = hasLanguage ? pathname : `/${lng}${pathname}`;

  // Check authentication status
  const isAuthenticated = request.cookies.has("access_token");

  // Handle language redirect if needed
  if (!hasLanguage) {
    const url = new URL(`/${defaultLanguage}${pathname}`, request.url);
    return NextResponse.redirect(url);
  }

  // Authentication logic
  if (path !== `/${lng}/auth/login` && !isAuthenticated) {
    console.log(`/${lng}/auth/login`, "redirecting to login");
    return NextResponse.redirect(new URL(`/${lng}/auth/login`, request.url));
  }

  if (path === `/${lng}/auth/login` && isAuthenticated) {``
    console.log("Redirecting to dashboard", lng);
    return NextResponse.redirect(new URL(`/${lng}/dashboard`, request.url));
  }

  return NextResponse.next();
}

// Match all paths except for api routes, static files, etc.
export const config = {
  matcher: [
    '/((?!api|_next|fonts|images|favicon.ico).*)',
  ],
};