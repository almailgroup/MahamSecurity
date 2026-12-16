import { NoAccess } from "@/components/shell/no-access";
import { RetryError } from "@/components/team/retry-error";
import { TeamLink } from "@/components/team/team-link";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, featureAccess, isOwner, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { first, isObjectId, safeReturnPath, type SearchParams } from "@/lib/team/list-params";
import { allPermissionIds } from "@/lib/team/roles";
import { requireAccess } from "@/server/auth";
import { countByRole, loadAllSubAdmins, loadPermissionGroups, loadRoleDetail } from "@/server/team";

import { RoleManage } from "../../role-dialogs";
import { CatalogueProblem, RoleForm } from "../../role-form";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getI18n();
  const { id } = await params;
  const role = isObjectId(id) ? await loadRoleDetail(id) : null;
  return { title: role ? t("roles.form.editTitle", { name: role.name }) : t("pages.roles.title") };
}

/** Edit a role's name and permissions; turn it off or on; delete it. Not your own role. */
export default async function EditRolePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(featureAccess.roleEdit);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/roles") as `/${string}`;
  const backHref = safeReturnPath(first((await searchParams).from), base);
  const back = (
    <div className="mb-4">
      <TeamLink href={backHref} icon="back" variant="ghost" size="md">
        {t("roles.form.back")}
      </TeamLink>
    </div>
  );

  const viewer = access.viewer;
  if (!isOwner(viewer) && isObjectId(id) && id === access.session.user.roleId) {
    return (
      <>
        {back}
        <Notice kind="error">{t("roles.errors.ownRole")}</Notice>
      </>
    );
  }

  const showPeople = canAccess(viewer, pageAccess.subAdmins);
  const [role, groups, people] = await Promise.all([
    isObjectId(id) ? loadRoleDetail(id) : Promise.resolve(null),
    loadPermissionGroups(),
    showPeople ? loadAllSubAdmins() : Promise.resolve(null),
  ]);
  if (role === undefined) {
    return (
      <>
        {back}
        <RetryError>{t("roles.list.loadFailed")}</RetryError>
      </>
    );
  }
  if (role === null) {
    return (
      <>
        {back}
        <Notice kind="error">{t("roles.errors.notFound")}</Notice>
      </>
    );
  }

  const count = people ? (countByRole(people)[role.id] ?? 0) : null;
  const activeCount = people ? (countByRole(people.filter((person) => person.active))[role.id] ?? 0) : null;
  const shown = new Set(groups ? allPermissionIds(groups) : []);

  return (
    <>
      {back}
      <PageHeader title={t("roles.form.editTitle", { name: role.name })} description={t("roles.form.editDescription")} />
      <div className="flex flex-col gap-6">
        {count !== null ? (
          <p className="text-body text-fg">{count === 0 ? t("roles.form.nobody") : t("roles.form.people", { count })}</p>
        ) : null}
        {!role.active ? <Notice>{t("roles.form.inactive")}</Notice> : null}
        {groups && groups.length > 0 ? (
          <RoleForm
            role={{ id: role.id, name: role.name, permissionIds: role.permissionIds.filter((permission) => shown.has(permission)) }}
            groups={groups}
            backHref={backHref}
          />
        ) : (
          <CatalogueProblem />
        )}
        <RoleManage
          role={{ id: role.id, name: role.name, active: role.active, people: count, activePeople: activeCount }}
          canToggle
          canDelete={canAccess(viewer, featureAccess.roleDelete)}
          listHref={backHref}
        />
      </div>
    </>
  );
}
