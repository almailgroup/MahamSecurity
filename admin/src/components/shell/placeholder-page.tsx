import type { Metadata } from "next";

import { appPages, type AppPageId } from "@/config/pages";
import { getI18n } from "@/i18n/server";

import { ComingSoon } from "../ui/coming-soon";
import { PageHeader } from "../ui/page-header";

/** `export const generateMetadata = pageMetadata("companies")` */
export function pageMetadata(id: AppPageId) {
  return async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return { title: t(appPages[id].titleKey) };
  };
}

/** A page that is not built yet: its header and a plain "coming in the next update" note. */
export async function PlaceholderPage({ id }: { id: AppPageId }) {
  const { t } = await getI18n();
  const page = appPages[id];
  return (
    <>
      <PageHeader title={t(page.titleKey)} description={t(page.descriptionKey)} />
      <ComingSoon title={t("common.comingSoon")} detail={t("common.comingSoonDetail")} />
    </>
  );
}
