import "server-only";

import { panelOfUserType } from "@/config/panels";
import type { Locale } from "@/i18n/config";

import { currentAddress, dashboardLocation, signInLocation } from "./panel-address";
import { readSession } from "./session/store";

/**
 * Where the not-found pages send the person: their own panel's dashboard when they are signed in
 * (on this address), else sign-in (on the welcome address when panels have their own).
 */
export async function homeLink(locale: Locale): Promise<{ kind: "dashboard" | "signIn"; href: string }> {
  const here = await currentAddress();
  const session = here.mode === "address" && here.panel === "welcome" ? null : await readSession();
  const own = session ? panelOfUserType(session.user.userType) : null;
  if (own && !(here.mode === "address" && here.panel !== own)) {
    return { kind: "dashboard", href: dashboardLocation(here, own, locale) };
  }
  return { kind: "signIn", href: signInLocation(here, locale) };
}
