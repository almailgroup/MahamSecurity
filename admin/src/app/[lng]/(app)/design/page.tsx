import type { Metadata } from "next";

import { pageMetadata } from "@/components/shell/placeholder-page";
import { PageHeader } from "@/components/ui/page-header";
import { appPages } from "@/config/pages";
import { getI18n } from "@/i18n/server";

import { DesignShowcase } from "./showcase";

export const generateMetadata: () => Promise<Metadata> = pageMetadata("design");

/** Living style guide: every component in every state. Not in the menu; used by the screenshots. */
export default async function DesignPage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t(appPages.design.titleKey)} description={t(appPages.design.descriptionKey)} />
      <DesignShowcase />
    </>
  );
}
