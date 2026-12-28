import { ContactChange } from "@/app/[lng]/(app)/profile/contact-change";
import { ChangePasswordForm } from "@/app/[lng]/(app)/profile/password/change-password-form";
import { TwoStepSetup } from "@/app/[lng]/(app)/profile/two-step/two-step-setup";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { PANEL_PREFIX } from "@/config/panels";
import type { PanelName } from "@/config/company-panel";
import { canUseOwnAccount } from "@/config/own-account";
import { getI18n } from "@/i18n/server";
import type { ContactStep } from "@/server/actions/profile";
import { loadPanelProfile, requirePanelPage } from "@/server/panel";
import { readSealedCookie } from "@/server/session/store";

import { PanelNoAccess } from "./panel-no-access";

/** My account → Change password (staff need `company_changes_password`). */
export async function PanelPasswordPage({ panel }: { panel: PanelName }) {
  const access = await requirePanelPage(panel === "company" ? "companyPassword" : "sitePassword");
  if (!access.allowed) return <PanelNoAccess panel={panel} missing={access.missing} />;
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("panel.pages.password")} description={t("pages.password.description")} />
      <Section title={t("account.security.password")} description={t("account.security.passwordHelp")} className="max-w-form">
        <ChangePasswordForm />
      </Section>
    </>
  );
}

/** My account → Two-step sign-in with Google Authenticator (every type may set it up). */
export async function PanelTwoStepPage({ panel }: { panel: PanelName }) {
  const { session, viewer } = await requirePanelPage(panel === "company" ? "companyTwoStep" : "siteTwoStep");
  const { t } = await getI18n();
  let on = session.user.twoFactor;
  if (canUseOwnAccount(viewer, "view")) {
    const profile = await loadPanelProfile();
    if (profile.ok) on = Number(profile.data?.google2faStatus) === 1 && profile.data?.is2faInconsistent !== true;
  }
  return (
    <>
      <PageHeader title={t("panel.pages.twoStep")} description={t("pages.twoStep.description")} />
      <TwoStepSetup on={on} />
    </>
  );
}

/** My account → Change email address or mobile number (staff need view and edit of their account). */
export async function PanelContactPage({ panel, type }: { panel: PanelName; type: "email" | "mobile" }) {
  const id = panel === "company" ? (type === "email" ? "companyEmail" : "companyMobile") : type === "email" ? "siteEmail" : "siteMobile";
  const access = await requirePanelPage(id);
  if (!access.allowed) return <PanelNoAccess panel={panel} missing={access.missing} />;
  const { t } = await getI18n();
  // A change already under way (for example after a reload) continues where it was.
  const progress = await readSealedCookie<ContactStep & { type: number }>("credential");
  const wanted = type === "email" ? 2 : 1;
  const initial: ContactStep =
    progress && progress.type === wanted
      ? { stage: progress.stage, contact: progress.contact, sentAt: progress.sentAt }
      : { stage: "start", contact: "", sentAt: 0 };
  const current = type === "email" ? access.session.user.email : access.session.user.mobile;
  return (
    <>
      <PageHeader
        title={t(type === "email" ? "panel.pages.email" : "panel.pages.mobile")}
        description={t(type === "email" ? "pages.changeEmail.description" : "pages.changeMobile.description")}
      />
      <ContactChange
        type={type}
        current={current || t("account.details.notSet")}
        initial={initial}
        accountPath={`${PANEL_PREFIX[panel]}/account`}
      />
    </>
  );
}
