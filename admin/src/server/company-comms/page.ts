import "server-only";

import { canComms, commsPages, type CommsKey, type CommsPageId } from "@/config/company-comms";
import type { PanelName } from "@/config/company-panel";
import { localizePath, type Locale } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

import { requirePanelPage, type PanelAccess } from "../panel";
import { companyClock, imageBase } from "../time/load";

export type CommsPage = PanelAccess & {
  panel: PanelName;
  /** The company's time zone (attendanceTimezone) for dates. */
  zone: string;
  imageBase: string;
  /** The page's own address with the language, for links and "back". */
  base: string;
  lang: Locale;
  /** Same rule as the Server Action behind each button. */
  can: (key: CommsKey) => boolean;
  /** The signed-in person. */
  me: { id: string; userType: number };
};

/** Guard and context of a Messages page: `const page = await commsPage("companySupport"); if (!page.allowed) …`. */
export async function commsPage(id: CommsPageId): Promise<CommsPage> {
  const access = await requirePanelPage(id);
  const { panel, path } = commsPages[id];
  const lang = await getLocale();
  const { zone } = companyClock(access.session);
  return {
    ...access,
    panel,
    zone,
    imageBase: imageBase(),
    base: localizePath(lang, path),
    lang,
    can: (key) => canComms(access.viewer, key, panel),
    me: { id: access.session.user.id, userType: access.session.user.userType },
  };
}
