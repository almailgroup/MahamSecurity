import { LockKeyhole } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { dashboardPath } from "@/config/panels";
import { PERMISSION_LABEL_KEYS, type PanelName } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";

/**
 * A company staff member whose role does not include the page: which permission is missing and
 * that the company owner can add it. The page's own data is never loaded. Server Component.
 */
export async function PanelNoAccess({ panel, missing }: { panel: PanelName; missing: string[] }) {
  const { t, locale } = await getI18n();
  const names = missing.map((key) => (PERMISSION_LABEL_KEYS[key] ? t(PERMISSION_LABEL_KEYS[key]) : key));
  return (
    <div className="flex flex-col items-center gap-5 rounded-card border border-outline bg-surface px-6 py-10 text-center sm:px-10">
      <span className="flex size-16 items-center justify-center rounded-pill bg-surface-muted text-fg">
        <LockKeyhole aria-hidden="true" className="size-8" strokeWidth={2} />
      </span>
      <h1 className="text-title font-bold text-fg">{t("panel.noAccess.title")}</h1>
      <div className="flex max-w-prose flex-col gap-2 text-body text-fg">
        {names.map((name) => (
          <p key={name}>{t("panel.noAccess.missing", { permission: name })}</p>
        ))}
        <p className="text-fg-muted">{t("panel.noAccess.owner")}</p>
      </div>
      <AreaLink href={localizePath(locale, dashboardPath(panel))} icon="back" size="lg" className="w-full sm:w-auto">
        {t("panel.noAccess.goDashboard")}
      </AreaLink>
    </div>
  );
}
