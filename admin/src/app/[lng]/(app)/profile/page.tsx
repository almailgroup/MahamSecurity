import { KeyRound, Mail, ShieldCheck, Smartphone } from "lucide-react";
import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { canAccess, canRequestOwnDeletion, featureAccess, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { photoUrl, requireSession, thumbnailUrl, viewerOf } from "@/server/auth";
import { loadProfile } from "@/server/shell";
import { toSessionUser } from "@/server/session/user";

import { AppearanceChoice } from "./appearance-choice";
import { DeleteAccountRequest } from "./delete-account-request";
import { NameForm } from "./name-form";
import { PhotoUpload } from "./photo-upload";

export const generateMetadata = pageMetadata("profile");

function Row({ label, value, action }: { label: string; value: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-t border-outline pt-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-label font-medium text-fg-muted">{label}</p>
        <p className="text-body break-words text-fg">
          <bdi dir="ltr">{value}</bdi>
        </p>
      </div>
      {action ? <div className="flex flex-none [&>*]:w-full sm:[&>*]:w-auto">{action}</div> : null}
    </div>
  );
}

/**
 * My account: details (name, photo, email, mobile), password and two-step sign-in, appearance and
 * language, and for sub admins the request to delete the account. What can be changed follows
 * the role (inventory §1: view needs `admin_profile_view`, changes also `admin_profile_update`).
 */
export default async function ProfilePage() {
  const session = await requireSession();
  const { t, locale } = await getI18n();
  const viewer = viewerOf(session);
  const canView = canAccess(viewer, featureAccess.profileView);
  const canEdit = canAccess(viewer, featureAccess.profileEdit);
  const canChangePassword = canAccess(viewer, pageAccess.password);

  // Fresh details from the server when the role allows it; otherwise the summary kept at sign-in.
  const loaded = canView ? await loadProfile() : null;
  const user = loaded?.ok ? { ...session.user, ...toSessionUser(loaded.data) } : session.user;
  const twoFactorOn = user.twoFactor;

  return (
    <>
      <PageHeader title={t("pages.profile.title")} description={t("pages.profile.description")} />
      <div className="flex max-w-form flex-col gap-6">
        <Section id="details" title={t("account.details.title")} description={t("account.details.description")}>
          {!canEdit ? (
            <Notice kind="info">{canView ? t("account.details.readOnly") : t("account.details.limited")}</Notice>
          ) : null}
          {loaded && !loaded.ok && loaded.error.kind === "network" ? (
            <Notice kind="error">{t("errors.network")}</Notice>
          ) : null}
          <PhotoUpload
            name={user.name}
            photo={photoUrl({ ...session, user })}
            thumb={thumbnailUrl({ ...session, user })}
            canEdit={canEdit}
          />
          {canEdit ? (
            <NameForm name={user.name} />
          ) : (
            <Row label={t("account.details.name")} value={user.name} />
          )}
          <Row
            label={t("account.details.email")}
            value={user.email || t("account.details.notSet")}
            action={
              canEdit ? (
                <ButtonLink href={localizePath(locale, "/profile/email")} variant="secondary" size="md" icon={<Mail />}>
                  {t("account.details.changeEmail")}
                </ButtonLink>
              ) : null
            }
          />
          <Row
            label={t("account.details.mobile")}
            value={user.mobile || t("account.details.notSet")}
            action={
              canEdit ? (
                <ButtonLink
                  href={localizePath(locale, "/profile/mobile")}
                  variant="secondary"
                  size="md"
                  icon={<Smartphone />}
                >
                  {t("account.details.changeMobile")}
                </ButtonLink>
              ) : null
            }
          />
        </Section>

        <Section id="security" title={t("account.security.title")} description={t("account.security.description")}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body text-fg">
              {canChangePassword ? t("account.security.passwordHelp") : t("account.security.passwordNoAccess")}
            </p>
            {canChangePassword ? (
              <ButtonLink
                href={localizePath(locale, "/profile/password")}
                variant="secondary"
                size="md"
                icon={<KeyRound />}
                className="w-full flex-none sm:w-auto"
              >
                {t("account.security.password")}
              </ButtonLink>
            ) : null}
          </div>
          <div className="flex flex-col gap-3 border-t border-outline pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body text-fg">
              {twoFactorOn ? t("account.security.twoStepOn") : t("account.security.twoStepOff")}
            </p>
            <ButtonLink
              href={localizePath(locale, "/profile/two-step")}
              variant="secondary"
              size="md"
              icon={<ShieldCheck />}
              className="w-full flex-none sm:w-auto"
            >
              {t("account.security.twoStep")}
            </ButtonLink>
          </div>
        </Section>

        <Section
          id="appearance"
          title={t("account.appearance.title")}
          description={t("account.appearance.description")}
        >
          <AppearanceChoice />
        </Section>

        {canRequestOwnDeletion(viewer) ? (
          <Section id="delete" title={t("account.deletion.title")} description={t("account.deletion.description")}>
            <DeleteAccountRequest />
          </Section>
        ) : null}
      </div>
    </>
  );
}
