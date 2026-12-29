import type { ReactNode } from "react";

import { LanguageSwitch } from "@/components/shell/language-switch";
import { SkipLink } from "@/components/shell/skip-link";
import { AuthHero } from "@/components/welcome/auth-hero";
import { getI18n } from "@/i18n/server";

/** Signed-out pages: the brand side on wide screens, then a centred card and a language switch. */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = await getI18n();
  return (
    <>
      <SkipLink label={t("a11y.skipToContent")} />
      <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <AuthHero />
        <div className="flex min-h-dvh flex-col">
          <header className="flex justify-end px-4 pt-4 sm:px-6 sm:pt-6">
            <LanguageSwitch />
          </header>
          <main
            id="main-content"
            tabIndex={-1}
            className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:items-center sm:pt-0"
          >
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
