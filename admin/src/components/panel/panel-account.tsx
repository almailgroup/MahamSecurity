import type { ReactNode } from "react";

import { AppearanceChoice } from "@/app/[lng]/(app)/profile/appearance-choice";
import { NameForm } from "@/app/[lng]/(app)/profile/name-form";
import { PhotoUpload } from "@/app/[lng]/(app)/profile/photo-upload";
import { ProfileLink } from "@/app/[lng]/(app)/profile/profile-link";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { PANEL_PREFIX } from "@/config/panels";
import type { PanelName } from "@/config/company-panel";
import { canUseOwnAccount } from "@/config/own-account";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { photoUrl, thumbnailUrl } from "@/server/auth";
import { headerCompanyName, loadPanelProfile, requirePanelPage } from "@/server/panel";
import { toSessionUser } from "@/server/session/user";

import { PanelDeleteAccount } from "./panel-delete-account";
import { PanelSignOut } from "./panel-sign-out";

function Row({ label, value, action }: { label: string; value: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-outline pt-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-label font-medium text-fg-muted">{label}</p>
        <p className="text-body break-words text-fg">
          <bdi dir="auto">{value}</bdi>
        </p>
      </div>
      {action ? <div className="flex flex-none [&>*]:w-full sm:[&>*]:w-auto">{action}</div> : null}
    </div>
  );
}

/**
 * My account for company owners, company staff and site management (people inventory §1.5–1.10):
 * details and photo, password and two-step sign-in, language and appearance, sign out, and the
 * request to delete the account. What a staff member can see or change follows their role.
 */
export async function PanelAccount({ panel }: { panel: PanelName }) {
  const { session, viewer } = await requirePanelPage(panel === "company" ? "companyAccount" : "siteAccount");
  const { t, locale } = await getI18n();
  const canView = canUseOwnAccount(viewer, "view");
  const canEdit = canUseOwnAccount(viewer, "edit");
  const canChangePassword = canUseOwnAccount(viewer, "password");
  const loaded = canView ? await loadPanelProfile() : null;
  const user = loaded?.ok ? { ...session.user, ...toSessionUser(loaded.data) } : session.user;
  const company = await headerCompanyName(session, loaded);
  const base = `${PANEL_PREFIX[panel]}/account`;
  const role =
    session.user.userType === 3 ? t("panel.roles.owner") : session.user.userType === 4 ? t("panel.roles.staff") : t("panel.roles.site");

  return (
    <>
      <PageHeader title={t("panel.pages.account")} description={t("panel.account.intro")} />
      <div className="flex max-w-form flex-col gap-6">
        <Section id="details" title={t("panel.account.details")} description={t("panel.account.detailsHelp")}>
          {!canView ? <Notice kind="info">{t("panel.account.noProfile")}</Notice> : null}
          {canView && !canEdit ? <Notice kind="info">{t("panel.account.readOnly")}</Notice> : null}
          {loaded && !loaded.ok && loaded.error.kind === "network" ? <Notice kind="error">{t("errors.network")}</Notice> : null}
          <PhotoUpload
            name={user.name}
            photo={photoUrl({ ...session, user })}
            thumb={thumbnailUrl({ ...session, user })}
            canEdit={canEdit}
          />
          {canEdit ? <NameForm name={user.name} /> : <Row label={t("account.details.name")} value={user.name} />}
          <Row label={t("panel.account.accountType")} value={role} />
          {company ? <Row label={t("panel.account.company")} value={company} /> : null}
          <Row
            label={t("account.details.email")}
            value={user.email || t("account.details.notSet")}
            action={
              canEdit ? (
                <ProfileLink href={localizePath(locale, `${base}/email`)} icon="email">
                  {t("account.details.changeEmail")}
                </ProfileLink>
              ) : null
            }
          />
          <Row
            label={t("account.details.mobile")}
            value={user.mobile || t("account.details.notSet")}
            action={
              canEdit ? (
                <ProfileLink href={localizePath(locale, `${base}/mobile`)} icon="mobile">
                  {t("account.details.changeMobile")}
                </ProfileLink>
              ) : null
            }
          />
        </Section>

        <Section id="security" title={t("account.security.title")} description={t("account.security.description")}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body text-fg">
              {canChangePassword ? t("account.security.passwordHelp") : t("panel.account.passwordNoAccess")}
            </p>
            {canChangePassword ? (
              <ProfileLink href={localizePath(locale, `${base}/password`)} icon="password" className="w-full flex-none sm:w-auto">
                {t("account.security.password")}
              </ProfileLink>
            ) : null}
          </div>
          <div className="flex flex-col gap-3 border-t border-outline pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body text-fg">{user.twoFactor ? t("account.security.twoStepOn") : t("account.security.twoStepOff")}</p>
            <ProfileLink href={localizePath(locale, `${base}/two-step`)} icon="twoStep" className="w-full flex-none sm:w-auto">
              {t("account.security.twoStep")}
            </ProfileLink>
          </div>
        </Section>

        <Section id="appearance" title={t("account.appearance.title")} description={t("account.appearance.description")}>
          <AppearanceChoice />
        </Section>

        <Section id="sign-out" title={t("panel.account.signOut")} description={t("panel.account.signOutHelp")}>
          <PanelSignOut />
        </Section>

        {canUseOwnAccount(viewer, "delete") ? (
          <Section
            id="delete"
            title={t("panel.account.delete.title")}
            description={`${t("panel.account.delete.intro")} ${session.user.userType === 3 ? t("panel.account.delete.whoOwner") : t("panel.account.delete.whoStaff")}`}
          >
            <PanelDeleteAccount name={user.name} />
          </Section>
        ) : null}
      </div>
    </>
  );
}
