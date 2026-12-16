import { House, LockKeyhole } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";

/**
 * A sub admin whose role does not include the page. Calm words and one way out; the page's own
 * content and data are never loaded. Server Component.
 */
export async function NoAccess() {
  const { t, locale } = await getI18n();
  return (
    <div className="flex flex-col items-center gap-5 rounded-card border border-outline bg-surface px-6 py-10 text-center sm:px-10">
      <span className="flex size-16 items-center justify-center rounded-pill bg-surface-muted text-fg">
        <LockKeyhole aria-hidden="true" className="size-8" strokeWidth={2} />
      </span>
      <h1 className="text-title font-bold text-fg">{t("access.title")}</h1>
      <p className="max-w-prose text-body text-fg-muted">{t("access.body")}</p>
      <ButtonLink href={localizePath(locale, "/dashboard")} icon={<House />} size="lg" className="w-full sm:w-auto">
        {t("common.goToDashboard")}
      </ButtonLink>
    </div>
  );
}
