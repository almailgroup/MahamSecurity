import "server-only";

import { missingPermissions, type PanelName } from "@/config/company-panel";
import { canPay, payAccess, payPages, type PayKey, type PayPageId } from "@/config/company-pay";
import { localizePath, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

import { requirePanelPage, type PanelAccess } from "../panel";
import { companyClock, imageBase } from "../time/load";

export type PayPage = PanelAccess & {
  panel: PanelName;
  zone: string;
  today: string;
  imageBase: string;
  /** The page's own address with the language, for links and "back". */
  base: string;
  lang: Locale;
  /** Same rule as the Server Action behind each button. */
  can: (key: PayKey) => boolean;
  /** Site management's own site (its account id); "" in the Company panel. */
  ownSite: string;
};

/**
 * Guard and context of a page of this area. `need` is the rule of a page that lives under another
 * one's path (details, edit): `await payPage("companyLeave", "leaveView")`.
 */
export async function payPage(id: PayPageId, need?: PayKey): Promise<PayPage> {
  const access = await requirePanelPage(id);
  const { panel, path } = payPages[id];
  const lang = await getLocale();
  const { zone, today } = companyClock(access.session);
  const extra = need && access.allowed && !canPay(access.viewer, need, panel);
  return {
    ...access,
    allowed: access.allowed && !extra,
    missing: extra ? missingPermissions(access.viewer, payAccess[need]) : access.missing,
    panel,
    zone,
    today,
    imageBase: imageBase(),
    base: localizePath(lang, path),
    lang,
    can: (key) => canPay(access.viewer, key, panel),
    ownSite: panel === "site" ? access.session.user.id : "",
  };
}
