import Image from "next/image";
import type { ReactNode } from "react";

import { SkipLink } from "@/components/shell/skip-link";
import { getI18n } from "@/i18n/server";

/**
 * Pages anyone can open without signing in (C8a): the legal pages and the visitor pass. The brand
 * at the top leads to the welcome page; each page has its own language links.
 */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const { t, locale } = await getI18n();
  return (
    <>
      <SkipLink label={t("a11y.skipToContent")} />
      <div className="flex min-h-dvh flex-col">
        <header className="border-b border-outline bg-surface px-4 sm:px-6">
          <div className="mx-auto flex w-full max-w-[48rem] items-center py-2">
            <a
              href={`/${locale}/login`}
              aria-label={t("publicPages.home")}
              className="inline-flex min-h-control-md items-center gap-3 rounded-control pe-2 text-body font-bold text-fg hover:bg-surface-muted"
            >
              <Image src="/maham-icon.png" alt="" width={40} height={40} className="rounded-control border border-outline bg-logo-bg" />
              <span>{t("welcome.brand")}</span>
            </a>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="flex-1 px-4 pt-5 pb-16 sm:px-6 sm:pt-8">
          <div className="mx-auto w-full max-w-[48rem]">{children}</div>
        </main>
      </div>
    </>
  );
}
