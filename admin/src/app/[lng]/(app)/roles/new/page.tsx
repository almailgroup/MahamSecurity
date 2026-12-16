import { NoAccess } from "@/components/shell/no-access";
import { TeamLink } from "@/components/team/team-link";
import { PageHeader } from "@/components/ui/page-header";
import { featureAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { first, safeReturnPath, type SearchParams } from "@/lib/team/list-params";
import { requireAccess } from "@/server/auth";
import { loadPermissionGroups } from "@/server/team";

import { CatalogueProblem, RoleForm } from "../role-form";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("roles.form.addTitle") };
}

/** Add a role: a name and the permissions, from the server's catalogue. */
export default async function NewRolePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(featureAccess.roleAdd);
  if (!access.allowed) return <NoAccess />;
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/roles") as `/${string}`;
  // Adding a role from the sub admin form comes back there.
  const from = first((await searchParams).from);
  const subAdmins = localizePath(locale, "/sub-admins") as `/${string}`;
  const backHref = from.startsWith(subAdmins) ? safeReturnPath(from, subAdmins) : safeReturnPath(from, base);
  const groups = await loadPermissionGroups();

  return (
    <>
      <div className="mb-4">
        <TeamLink href={backHref} icon="back" variant="ghost" size="md">
          {t("roles.form.back")}
        </TeamLink>
      </div>
      <PageHeader title={t("roles.form.addTitle")} description={t("roles.form.addDescription")} />
      {groups && groups.length > 0 ? <RoleForm groups={groups} backHref={backHref} /> : <CatalogueProblem />}
    </>
  );
}
