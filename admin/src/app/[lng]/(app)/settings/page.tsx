import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, featureAccess, pageAccess } from "@/config/access";
import { getI18n } from "@/i18n/server";
import { toAdminSettings } from "@/lib/team/admin-settings";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";

import { SettingsForm } from "./settings-form";

export const generateMetadata = pageMetadata("settings");

/** Platform settings (GET /admin-setting): support ticket timing and the chat edit window. */
export default async function SettingsPage() {
  const access = await requireAccess(pageAccess.settings);
  if (!access.allowed) return <NoAccess />;
  const { t } = await getI18n();
  const result = await pageApi<unknown>("/admin-setting");

  return (
    <>
      <PageHeader title={t("pages.settings.title")} description={t("pages.settings.description")} />
      {result.ok ? (
        <SettingsForm settings={toAdminSettings(result.data)} canEdit={canAccess(access.viewer, featureAccess.settingsEdit)} />
      ) : (
        <RetryError>{t("settings.loadFailed")}</RetryError>
      )}
    </>
  );
}
