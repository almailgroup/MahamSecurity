import "server-only";

import type { PanelName } from "@/config/company-panel";
import { canTime, timePages, type TimeKey, type TimePageId } from "@/config/company-time";
import { localizePath, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

import { requirePanelPage, type PanelAccess } from "../panel";
import { companyClock, imageBase } from "./load";

export type TimePage = PanelAccess & {
  panel: PanelName;
  zone: string;
  today: string;
  imageBase: string;
  /** The page's own address with the language, for links and "back". */
  base: string;
  lang: Locale;
  /** Same rule as the Server Action behind each button. */
  can: (key: TimeKey) => boolean;
  /** Site management's own site (its account id); "" in the Company panel. */
  ownSite: string;
};

/** Guard and context of a time page: `const page = await timePage("companyShifts"); if (!page.allowed) …`. */
export async function timePage(id: TimePageId): Promise<TimePage> {
  const access = await requirePanelPage(id);
  const { panel, path } = timePages[id];
  const lang = await getLocale();
  const { zone, today } = companyClock(access.session);
  return {
    ...access,
    panel,
    zone,
    today,
    imageBase: imageBase(),
    base: localizePath(lang, path),
    lang,
    can: (key) => canTime(access.viewer, key, panel),
    ownSite: panel === "site" ? access.session.user.id : "",
  };
}
