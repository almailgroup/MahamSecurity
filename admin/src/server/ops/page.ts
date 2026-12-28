import "server-only";

import { canPanelAccess, type PanelName } from "@/config/company-panel";
import { canOps, opsPages, type OpsKey, type OpsPageId } from "@/config/company-ops";
import { localizePath, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";
import { hhmmInZone } from "@/lib/time/format";
import type { Me } from "@/lib/ops/incidents";

import { requirePanelPage, type PanelAccess } from "../panel";
import { companyClock, imageBase } from "../time/load";
import { meOf } from "./access";

export type OpsPage = PanelAccess & {
  panel: PanelName;
  zone: string;
  today: string;
  /** The company's time of day now ("HH:mm"), for "not in the future" checks. */
  nowTime: string;
  imageBase: string;
  /** The page's own address with the language, for links and "back". */
  base: string;
  lang: Locale;
  /** Same rule as the Server Action behind each button. */
  can: (key: OpsKey) => boolean;
  /** A rule of another area (a staff member with `site_list` may filter by site …). */
  has: (permission: string) => boolean;
  me: Me;
};

/** Guard and context of an operations page: `const page = await opsPage("companyIncidents"); if (!page.allowed) …`. */
export async function opsPage(id: OpsPageId): Promise<OpsPage> {
  const access = await requirePanelPage(id);
  const { panel, path } = opsPages[id];
  const lang = await getLocale();
  const { zone, today } = companyClock(access.session);
  return {
    ...access,
    panel,
    zone,
    today,
    nowTime: hhmmInZone(new Date().toISOString(), zone),
    imageBase: imageBase(),
    base: localizePath(lang, path),
    lang,
    can: (key) => canOps(access.viewer, key, panel),
    has: (permission) => canPanelAccess(access.viewer, { kind: "all", permissions: [permission] }, panel),
    me: meOf(access.session),
  };
}
