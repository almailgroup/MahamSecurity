import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { AdminBasePath } from "@/Constant"

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const { pathname } = new URL(request.url);
  const isAuthenticated = request.cookies.has("access_token");


  if (path !== "/auth/login" && !isAuthenticated) {
    return NextResponse.redirect(new URL(`${AdminBasePath}/auth/login`, request.url));
  }

  if (path === "/auth/login" && isAuthenticated) {
    return NextResponse.redirect(new URL(`${AdminBasePath}/dashboard`, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|public|images|assets).*)",
  ],};