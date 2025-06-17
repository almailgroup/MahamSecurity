import { NextRequest, NextResponse } from 'next/server';

const defaultLanguage = 'en';

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const cookies = request.cookies;
  if (pathname === '/firebase-messaging-sw.js') {
    return NextResponse.next({ headers: {} });
  }
  // Get language from cookie if exists, otherwise use default
  const preferredLanguage = cookies.get('preferred_language')?.value || defaultLanguage;
  const cookieData: any = cookies.get('security');

  // Check if pathname already has a locale
  const matchResult = pathname.match(/^\/([a-z]{2})(\/|$)/);
  const hasLanguage = matchResult !== null;
  const pathLanguage = hasLanguage ? matchResult[1] : preferredLanguage;

  // Get the path without the language prefix
  const path = hasLanguage ? pathname : `/${pathLanguage}${pathname}`;

  // Check authentication status
  let accessToken: string | null = null;
  if (cookieData?.value) {
    try {
      const parsedData = JSON.parse(cookieData.value);
      accessToken = parsedData.accessToken || null;
    } catch (error) {
    }
  }

  // Handle language redirect if needed
  if (!hasLanguage) {
    const url = new URL(`/${pathLanguage}${pathname}`, request.url);
    return NextResponse.redirect(url);
  }

  // Set public path not check authentic
  const publicPaths = [
    `/${pathLanguage}/auth/login`,
    `/${pathLanguage}/auth/forgot-password`,
    `/${pathLanguage}/auth/otp-verification`,
    `/${pathLanguage}/auth/reset-password`,

  ];

  // Authentication logic
  if (!publicPaths.includes(path) && !accessToken) {
    const loginUrl = new URL(`/${pathLanguage}/auth/login`, request.url);
    return NextResponse.redirect(loginUrl);
  }

  if (path === `/${pathLanguage}/auth/login` && accessToken) {
    // Redirect to dashboard with the same language
    return NextResponse.redirect(new URL(`/${pathLanguage}/dashboard`, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|public|images|assets).*)",
  ],
};