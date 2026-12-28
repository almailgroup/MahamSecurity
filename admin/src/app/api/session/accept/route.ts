import { NextResponse, type NextRequest } from "next/server";

import { dashboardPath } from "@/config/panels";
import { defaultLocale, isLocale } from "@/i18n/config";
import { resolveAddress, SITE_HEADER } from "@/lib/panel-routing";
import { openHandoff } from "@/server/session/handoff";
import { COOKIES, cookieOptions, DEVICE_COOKIE_SECONDS, sealSession, sessionMaxAge } from "@/server/session/session";
import { getPanelSettings, getServerSettings } from "@/server/settings";

/**
 * The end of the sign-in handoff (plan §2): the welcome address posts a sealed one-minute pass
 * here, on the panel's own address. Checked: the pass's purpose and expiry, that it was made for
 * this address's panel, that the account belongs to it, and that the form came from the welcome
 * address. Then this address gets its own session and device cookies and the browser opens the
 * Dashboard (or the page it asked for inside this panel). Any failure opens the welcome sign-in
 * with a plain sentence. The pass is never put in an address or a log.
 */
export async function POST(request: NextRequest) {
  let origins = null;
  let secret = "";
  try {
    origins = getPanelSettings().panelOrigins;
    secret = getServerSettings().sessionSecret;
  } catch {
    origins = null;
  }
  const form = await request.formData().catch(() => null);
  const lang = (() => {
    const value = form?.get("lang");
    return isLocale(value) ? value : defaultLocale;
  })();
  const here = resolveAddress(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    request.headers.get(SITE_HEADER),
    origins,
  );
  const failed = () => {
    const path = `/${lang}/login?reason=handoff`;
    return NextResponse.redirect(origins ? new URL(path, origins.welcome) : new URL(path, request.nextUrl), 303);
  };
  if (!origins || !secret || here.mode !== "address" || !here.panel || here.panel === "welcome") return failed();
  // Only the welcome address's own sign-in form may post a pass here.
  if (request.headers.get("origin") !== origins.welcome) return failed();

  const check = await openHandoff(form?.get("pass"), secret, here.panel);
  if (!check.ok) return failed();
  const { session, deviceId, next } = check.pass;
  const response = NextResponse.redirect(new URL(next ?? `/${lang}${dashboardPath(here.panel)}`, origins[here.panel]), 303);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(COOKIES.session, await sealSession(session, secret), cookieOptions(sessionMaxAge(session)));
  response.cookies.set(COOKIES.device, deviceId, cookieOptions(DEVICE_COOKIE_SECONDS));
  return response;
}

/** Only POST: a pass never travels in an address. */
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL("/", request.nextUrl), 303);
}
