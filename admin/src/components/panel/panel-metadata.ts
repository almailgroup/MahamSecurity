import type { Metadata } from "next";

import { panelPages, type PanelPageId } from "@/config/company-panel";
import { getI18n } from "@/i18n/server";

/** `export const generateMetadata = panelMetadata("companyDashboard")` */
export function panelMetadata(id: PanelPageId) {
  return async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return { title: t(panelPages[id].titleKey) };
  };
}
