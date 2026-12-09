"use client";

import { CircleAlert, House, RefreshCw } from "lucide-react";
import { useEffect } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { useI18n } from "@/i18n/client";
import { localizePath } from "@/i18n/config";

/** Shown when a page fails. Plain words, Try again, and a way back to the Dashboard. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { t, locale } = useI18n();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center px-4 py-12">
      <title>{`${t("pages.error.title")} · ${t("app.shortName")}`}</title>
      <div className="flex w-full max-w-[36rem] flex-col items-center gap-5 rounded-card border border-outline bg-surface px-6 py-10 text-center sm:px-10">
        <span className="flex size-16 items-center justify-center rounded-pill bg-surface-muted text-danger-fg">
          <CircleAlert aria-hidden="true" className="size-8" strokeWidth={2} />
        </span>
        <h1 className="text-title font-bold text-fg">{t("pages.error.title")}</h1>
        <p className="text-body text-fg-muted">{t("pages.error.description")}</p>
        <ButtonRow className="w-full justify-center">
          <Button icon={RefreshCw} onClick={() => retry()}>
            {t("common.tryAgain")}
          </Button>
          <ButtonLink href={localizePath(locale, "/dashboard")} variant="secondary" icon={House}>
            {t("common.goToDashboard")}
          </ButtonLink>
        </ButtonRow>
      </div>
    </main>
  );
}
