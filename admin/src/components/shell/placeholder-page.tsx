import type { Metadata } from "next";

import { pageAccess } from "@/config/access";
import { appPages, type AppPageId } from "@/config/pages";
import { getI18n } from "@/i18n/server";
import { requireAccess } from "@/server/auth";

import { ComingSoon } from "../ui/coming-soon";
import { PageHeader } from "../ui/page-header";
import { NoAccess } from "./no-access";

/** `export const generateMetadata = pageMetadata("companies")` */
export function pageMetadata(id: AppPageId) {
  return async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    return { title: t(appPages[id].titleKey) };
  };
}

/**
 * A page that is not built yet: its header and a plain "coming in the next update" note.
 * Its access rule is already checked, so a sub admin without the permission sees "no access".
 */
export async function PlaceholderPage({ id }: { id: AppPageId }) {
  const access = await requireAccess(pageAccess[id]);
  if (!access.allowed) return <NoAccess />;
  const { t } = await getI18n();
  const page = appPages[id];
  return (
    <>
      <PageHeader title={t(page.titleKey)} description={t(page.descriptionKey)} />
      <ComingSoon title={t("common.comingSoon")} detail={t("common.comingSoonDetail")} />
    </>
  );
}
