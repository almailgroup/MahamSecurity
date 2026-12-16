import { NoAccess } from "@/components/shell/no-access";
import { TeamLink } from "@/components/team/team-link";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, featureAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { first, safeReturnPath, type SearchParams } from "@/lib/team/list-params";
import { requireAccess } from "@/server/auth";
import { loadRoleChoices } from "@/server/team-choices";

import { SubAdminForm } from "../sub-admin-form";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("subAdmins.form.addTitle") };
}

/** Add a sub admin. Back and Cancel return to the list as it was (filters kept). */
export default async function NewSubAdminPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(featureAccess.subAdminAdd);
  if (!access.allowed) return <NoAccess />;
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const base = localizePath(locale, "/sub-admins") as `/${string}`;
  const backHref = safeReturnPath(first((await searchParams).from), base);
  const roles = await loadRoleChoices(i18n);
  const createRoleHref = canAccess(access.viewer, featureAccess.roleAdd) ? localizePath(locale, "/roles/new") : null;

  return (
    <>
      <div className="mb-4">
        <TeamLink href={backHref} icon="back" variant="ghost" size="md">
          {t("subAdmins.details.back")}
        </TeamLink>
      </div>
      <PageHeader title={t("subAdmins.form.addTitle")} description={t("subAdmins.form.addDescription")} />
      <SubAdminForm roles={roles} self={false} backHref={backHref} createRoleHref={createRoleHref} />
    </>
  );
}
