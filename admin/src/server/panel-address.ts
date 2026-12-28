import "server-only";

import { headers } from "next/headers";

import { dashboardPath, type AccountPanel, type PanelOrigins } from "@/config/panels";
import { resolveAddress, SITE_HEADER, type Address } from "@/lib/panel-routing";

import { getPanelSettings } from "./settings";

export type CurrentAddress = Address & { origins: PanelOrigins | null };

/** The panel address of the current request (Server Components, Server Actions, Route Handlers). */
export async function currentAddress(): Promise<CurrentAddress> {
  const list = await headers();
  let origins: PanelOrigins | null = null;
  try {
    origins = getPanelSettings().panelOrigins;
  } catch {
    origins = null;
  }
  const host = list.get("x-forwarded-host") ?? list.get("host");
  return { ...resolveAddress(host, list.get(SITE_HEADER), origins), origins };
}

const withQuery = (path: string, query?: Record<string, string>) => {
  const text = new URLSearchParams(query ?? {}).toString();
  return text ? `${path}?${text}` : path;
};

/**
 * The sign-in page: on a panel's own address the welcome address's sign-in (a full address), in
 * single-host mode `/[lng]/login` on this host.
 */
export function signInLocation(here: CurrentAddress, lang: string, query?: Record<string, string>): string {
  const path = withQuery(`/${lang}/login`, query);
  if (here.mode === "address" && here.origins && here.panel !== "welcome") return `${here.origins.welcome}${path}`;
  return path;
}

/** A page of `panel` (path with its language), as a full address when the panel has its own. */
export function panelLocation(here: CurrentAddress, panel: AccountPanel, path: string): string {
  if (here.mode === "address" && here.origins) return `${here.origins[panel]}${path}`;
  return path;
}

/** The panel's Dashboard for this address. */
export function dashboardLocation(here: CurrentAddress, panel: AccountPanel, lang: string): string {
  return panelLocation(here, panel, `/${lang}${dashboardPath(panel)}`);
}
