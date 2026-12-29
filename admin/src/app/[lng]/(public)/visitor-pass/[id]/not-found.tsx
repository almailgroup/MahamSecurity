import { SearchX } from "lucide-react";

import { HomeButton } from "@/components/public/home-button";
import { PassHeading } from "@/components/public/visitor-pass";
import { EmptyState } from "@/components/ui/empty-state";
import { getI18n } from "@/i18n/server";
import { homeLink } from "@/server/public-home";

/** A wrong or unknown pass number: plain words, and the way to sign-in or the dashboard. */
export default async function PassNotFound() {
  const { t, locale } = await getI18n();
  const home = await homeLink(locale);
  return (
    <div className="flex flex-col gap-5">
      <title>{`${t("publicPages.pass.notFound.title")} · ${t("app.shortName")}`}</title>
      <PassHeading />
      <EmptyState
        icon={SearchX}
        action={
          <HomeButton href={home.href} kind={home.kind}>
            {home.kind === "dashboard" ? t("publicPages.notFound.dashboard") : t("publicPages.notFound.signIn")}
          </HomeButton>
        }
      >
        <h2 className="text-heading font-bold text-fg">{t("publicPages.pass.notFound.title")}</h2>
        <p className="mt-2 text-fg-muted">{t("publicPages.pass.notFound.body")}</p>
      </EmptyState>
    </div>
  );
}
