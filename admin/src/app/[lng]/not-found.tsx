import { FileSearch } from "lucide-react";

import { HomeButton } from "@/components/public/home-button";
import { getI18n } from "@/i18n/server";
import { homeLink } from "@/server/public-home";

/**
 * Plain words and one way out: the person's dashboard when signed in, else sign-in (C8a). Server
 * Component, so it adds no script to other pages beyond the button.
 */
export default async function NotFound() {
  const { t, locale } = await getI18n();
  const home = await homeLink(locale);
  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center px-4 py-12">
      <title>{`${t("pages.notFound.title")} · ${t("app.shortName")}`}</title>
      <div className="flex w-full max-w-[36rem] flex-col items-center gap-5 rounded-card border border-outline bg-surface px-6 py-10 text-center sm:px-10">
        <span className="flex size-16 items-center justify-center rounded-pill bg-surface-muted text-fg">
          <FileSearch aria-hidden="true" className="size-8" strokeWidth={2} />
        </span>
        <h1 className="text-title font-bold text-fg">{t("pages.notFound.title")}</h1>
        <p className="text-body text-fg-muted">{t("pages.notFound.description")}</p>
        <HomeButton href={home.href} kind={home.kind}>
          {home.kind === "dashboard" ? t("publicPages.notFound.dashboard") : t("publicPages.notFound.signIn")}
        </HomeButton>
      </div>
    </main>
  );
}
