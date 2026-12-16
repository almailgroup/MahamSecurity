import { NextResponse, type NextRequest } from "next/server";

import { defaultLocale, isLocale } from "@/i18n/config";
import { isFreshToken } from "@/lib/jwt";
import { safeNextPath } from "@/lib/next-path";
import { refreshTokens, withTokens } from "@/server/session/refresh";
import { deleteSession, readSessionUncached, writeSession } from "@/server/session/store";

/**
 * A page got 401 from the backend although the proxy had just checked the token (for example the
 * token was revoked). Pages cannot set cookies, so they send the browser here: renew the tokens
 * once and go back, or end the session and open sign-in with "Your session has ended".
 */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const first = next?.split("/")[1];
  const lang = isLocale(first) ? first : defaultLocale;
  const signIn = (reason?: "ended") => {
    const url = new URL(`/${lang}/login`, request.nextUrl);
    if (reason) url.searchParams.set("reason", reason);
    if (next) url.searchParams.set("next", next);
    return NextResponse.redirect(url, 303);
  };

  const session = await readSessionUncached();
  if (!session) return signIn();

  // A token renewed seconds ago that the backend still refuses: renewing again would loop.
  if (!isFreshToken(session.accessToken)) {
    const result = await refreshTokens(session.refreshToken, lang);
    if (result.ok) {
      await writeSession(withTokens(session, result));
      return NextResponse.redirect(new URL(next ?? `/${lang}/dashboard`, request.nextUrl), 303);
    }
  }
  await deleteSession();
  return signIn("ended");
}
