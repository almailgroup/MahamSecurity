import { PageHeader } from "@/components/ui/page-header";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { canAccess, featureAccess } from "@/config/access";
import { getI18n } from "@/i18n/server";
import { requireSession, viewerOf } from "@/server/auth";
import { loadProfile } from "@/server/shell";

import { TwoStepSetup } from "./two-step-setup";

export const generateMetadata = pageMetadata("twoStep");

/** Two-step sign-in with Google Authenticator: explain, QR code and key, code to turn on; or turn off. */
export default async function TwoStepPage() {
  const session = await requireSession();
  const { t } = await getI18n();
  let on = session.user.twoFactor;
  if (canAccess(viewerOf(session), featureAccess.profileView)) {
    const profile = await loadProfile();
    if (profile.ok) on = Number(profile.data?.google2faStatus) === 1 && profile.data?.is2faInconsistent !== true;
  }
  return (
    <>
      <PageHeader title={t("pages.twoStep.title")} description={t("pages.twoStep.description")} />
      <TwoStepSetup on={on} />
    </>
  );
}
