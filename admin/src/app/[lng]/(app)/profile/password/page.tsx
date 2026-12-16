import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { pageAccess } from "@/config/access";
import { getI18n } from "@/i18n/server";
import { requireAccess } from "@/server/auth";

import { ChangePasswordForm } from "./change-password-form";

export const generateMetadata = pageMetadata("password");

/** Change your own password. A sub admin needs `admin_changes_password`. */
export default async function ChangePasswordPage() {
  const access = await requireAccess(pageAccess.password);
  if (!access.allowed) return <NoAccess />;
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("pages.password.title")} description={t("pages.password.description")} />
      <Section title={t("account.security.password")} description={t("account.security.passwordHelp")} className="max-w-form">
        <ChangePasswordForm />
      </Section>
    </>
  );
}
