import "server-only";

import { missingPermissions } from "@/config/company-panel";
import { canSetup, setupAccess, setupPages, type SetupKey, type SetupPageId } from "@/config/company-setup";
import { localizePath, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

import { requirePanelPage, type PanelAccess } from "../panel";
import { companyClock, imageBase } from "../time/load";

export type SetupPage = PanelAccess & {
  panel: "company";
  zone: string;
  today: string;
  imageBase: string;
  /** The page's own address with the language, for links and "back". */
  base: string;
  lang: Locale;
  /** Same rule as the Server Action behind each button. */
  can: (key: SetupKey) => boolean;
};

/** Guard and context of a page of this area; `need` is an extra rule the page's content needs. */
export async function setupPage(id: SetupPageId, need?: SetupKey): Promise<SetupPage> {
  const access = await requirePanelPage(id);
  const lang = await getLocale();
  const { zone, today } = companyClock(access.session);
  const extra = need && access.allowed && !canSetup(access.viewer, need);
  return {
    ...access,
    panel: "company",
    allowed: access.allowed && !extra,
    missing: extra ? missingPermissions(access.viewer, setupAccess[need]) : access.missing,
    zone,
    today,
    imageBase: imageBase(),
    base: localizePath(lang, setupPages[id].path),
    lang,
    can: (key) => canSetup(access.viewer, key),
  };
}
