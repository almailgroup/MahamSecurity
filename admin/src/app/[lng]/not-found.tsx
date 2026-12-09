import { FileSearch, House } from "lucide-react";
import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/button";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("pages.notFound.title") };
}

/** Plain words and one way out. Server Component, so it adds no script to other pages. */
export default async function NotFound() {
  const { t, locale } = await getI18n();
  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-[36rem] flex-col items-center gap-5 rounded-card border border-outline bg-surface px-6 py-10 text-center sm:px-10">
        <span className="flex size-16 items-center justify-center rounded-pill bg-surface-muted text-fg">
          <FileSearch aria-hidden="true" className="size-8" strokeWidth={2} />
        </span>
        <h1 className="text-title font-bold text-fg">{t("pages.notFound.title")}</h1>
        <p className="text-body text-fg-muted">{t("pages.notFound.description")}</p>
        <ButtonLink href={localizePath(locale, "/dashboard")} icon={<House />} size="lg" className="w-full sm:w-auto">
          {t("common.goToDashboard")}
        </ButtonLink>
      </div>
    </main>
  );
}
