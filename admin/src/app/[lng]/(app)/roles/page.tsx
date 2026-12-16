import { redirect } from "next/navigation";

import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { RetryError } from "@/components/team/retry-error";
import { TeamLink } from "@/components/team/team-link";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess, featureAccess, isOwner, pageAccess } from "@/config/access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { first, listHref, pageCount, readListParams, type SearchParams } from "@/lib/team/list-params";
import { roleSummaryText } from "@/lib/team/role-summary-text";
import { requireAccess } from "@/server/auth";
import { countByRole, loadAllSubAdmins, loadPermissionGroups, loadRolePage, loadRoleSummaries } from "@/server/team";

import { RoleList, type RoleListRow, type RoleStatusFilter } from "./role-list";

export const generateMetadata = pageMetadata("roles");

const statusParam = { active: 1, off: 2 } as const;

/** Roles: what each allows in one sentence, how many people have it, turn on or off, edit, delete. */
export default async function RolesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(pageAccess.roles);
  if (!access.allowed) return <NoAccess />;
  const params = await searchParams;
  const { page, limit, search } = readListParams(params);
  const statusText = first(params.status);
  const status: RoleStatusFilter = statusText === "active" || statusText === "off" ? statusText : "";
  const { t, locale, intlLocale } = await getI18n();
  const base = localizePath(locale, "/roles");
  const filters = { search, status, limit, page };
  const viewer = access.viewer;
  const showPeople = canAccess(viewer, pageAccess.subAdmins);

  const [data, groups, people] = await Promise.all([
    loadRolePage({ page, limit, search, status: status ? statusParam[status] : undefined }),
    loadPermissionGroups(),
    showPeople ? loadAllSubAdmins() : Promise.resolve(null),
  ]);
  if (data && data.rows.length === 0 && page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filters, page: pageCount(data.meta.total, limit) }));
  }
  const here = listHref(base, filters);
  const canAdd = canAccess(viewer, featureAccess.roleAdd);

  let rows: RoleListRow[] = [];
  if (data) {
    const summaries = await loadRoleSummaries(
      data.rows.map((row) => row.id),
      groups,
    );
    const counts = people ? countByRole(people) : null;
    const activeCounts = people ? countByRole(people.filter((person) => person.active)) : null;
    const ownRoleId = isOwner(viewer) ? "" : access.session.user.roleId;
    rows = data.rows.map((row) => ({
      ...row,
      summary: roleSummaryText(summaries[row.id] ?? null, t, intlLocale),
      people: counts ? (counts[row.id] ?? 0) : null,
      activePeople: activeCounts ? (activeCounts[row.id] ?? 0) : null,
      own: Boolean(ownRoleId) && row.id === ownRoleId,
    }));
  }

  return (
    <>
      <PageHeader
        title={t("pages.roles.title")}
        description={t("pages.roles.description")}
        action={
          canAdd ? (
            <TeamLink href={`${base}/new?from=${encodeURIComponent(here)}`} icon="add">
              {t("roles.list.add")}
            </TeamLink>
          ) : null
        }
      />
      {data ? (
        <RoleList
          rows={rows}
          meta={data.meta}
          filters={filters}
          base={base}
          here={here}
          canEdit={canAccess(viewer, featureAccess.roleEdit)}
          canDelete={canAccess(viewer, featureAccess.roleDelete)}
          showPeople={showPeople && people !== null}
        />
      ) : (
        <RetryError>{t("roles.list.loadFailed")}</RetryError>
      )}
    </>
  );
}
