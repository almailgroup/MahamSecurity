import { ShieldCheck } from "lucide-react";

import { RetryError } from "@/components/companies/retry-error";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { firstParam, isObjectId, pageCount, readLimit, readPage, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { cleanSearch } from "@/lib/team/list-params";
import { roleSummaryText } from "@/lib/team/role-summary-text";
import { requirePanelPage, requirePanelRule } from "@/server/panel";
import { loadCompanyPermissionSections } from "@/server/people";
import { countByRole, loadAllSubAdmins, loadRoleDetail, loadRolePage, loadRoleSummaries } from "@/server/team";
import { addCompanyRole, updateCompanyRole } from "@/server/actions/people-staff";
import { CatalogueProblem, RoleForm } from "@/app/[lng]/(app)/roles/role-form";

import { PeopleLink } from "./parts";
import { CompanyRoleList, type CompanyRoleRow } from "./role-list";
import { RoleManage } from "./role-manage";

const statusParam = { active: 1, off: 2 } as const;

/** Roles (inventory §6.1, §6.2). Companies may add roles (the old portal hid the button). */
export async function RolesScreen({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage("companyRoles");
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer, session } = access;
  const { t, locale, intlLocale } = await getI18n();
  const query = await searchParams;
  const statusText = firstParam(query.status);
  const filters = {
    search: cleanSearch(firstParam(query.search)),
    status: (statusText === "active" || statusText === "off" ? statusText : "") as "" | "active" | "off",
    page: readPage(firstParam(query.page)),
    limit: readLimit(firstParam(query.limit)),
  };
  const showPeople = canPanelAccess(viewer, peopleAccess.staff);
  const [data, groups, people] = await Promise.all([
    loadRolePage({ ...filters, status: filters.status ? statusParam[filters.status] : undefined }),
    loadCompanyPermissionSections(),
    showPeople ? loadAllSubAdmins() : Promise.resolve(null),
  ]);
  const base = localizePath(locale, "/company/roles");
  const addHref = canPanelAccess(viewer, peopleAccess.roleAdd) ? `${base}/new` : null;
  let rows: CompanyRoleRow[] = [];
  if (data) {
    const summaries = await loadRoleSummaries(
      data.rows.map((row) => row.id),
      groups,
    );
    const counts = people ? countByRole(people) : null;
    const ownRoleId = session.user.userType === 4 ? session.user.roleId : "";
    rows = data.rows.map((row) => ({
      ...row,
      summary: roleSummaryText(summaries[row.id] ?? null, t, intlLocale),
      people: counts ? (counts[row.id] ?? 0) : null,
      own: Boolean(ownRoleId) && row.id === ownRoleId,
    }));
  }
  return (
    <div className="flex flex-col">
      <PageHeader
        title={t("companyPeople.pages.roles")}
        description={t("companyPeople.roles.intro")}
        note={data ? t("companyPeople.roles.count", { count: data.meta.total }) : undefined}
        action={
          addHref ? (
            <PeopleLink href={addHref} icon="add">
              {t("companyPeople.roles.add")}
            </PeopleLink>
          ) : null
        }
      />
      <Notice className="mb-6">{t("companyPeople.roles.defaultsNote")}</Notice>
      {data ? (
        <CompanyRoleList
          rows={rows}
          meta={data.meta}
          filters={filters}
          base={base}
          canOpen={canPanelAccess(viewer, peopleAccess.roleEdit) || canPanelAccess(viewer, peopleAccess.roleDelete)}
          addHref={addHref}
          totalPages={pageCount(data.meta.total, data.meta.limit)}
        />
      ) : (
        <RetryError>{t("companyPeople.roles.loadFailed")}</RetryError>
      )}
    </div>
  );
}

/** Add a role. */
export async function NewRoleScreen({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage("companyRoleNew");
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/company/roles");
  const back = safeReturnPath(firstParam((await searchParams).from), base);
  const groups = await loadCompanyPermissionSections();
  return (
    <div className="flex flex-col">
      <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
        {t("companyPeople.roles.back")}
      </PeopleLink>
      <PageHeader title={t("companyPeople.roles.addTitle")} description={t("companyPeople.roles.addIntro")} />
      {groups ? <RoleForm groups={groups} backHref={back} addAction={addCompanyRole} updateAction={updateCompanyRole} /> : <CatalogueProblem />}
    </div>
  );
}

/** One role: what it allows (edit), turn it on or off, delete it. Your own role is shown only. */
export async function RoleDetailsScreen({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const access = await requirePanelRule("company", peopleAccess.roles);
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer, session } = access;
  const { id } = await params;
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/company/roles");
  const back = safeReturnPath(firstParam((await searchParams).from), base);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companyPeople.roles.back")}
    </PeopleLink>
  );
  const [role, groups, people] = await Promise.all([
    isObjectId(id) ? loadRoleDetail(id) : Promise.resolve(null),
    loadCompanyPermissionSections(),
    canPanelAccess(viewer, peopleAccess.staff) ? loadAllSubAdmins() : Promise.resolve(null),
  ]);
  if (role === undefined) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{t("companyPeople.roles.loadFailed")}</RetryError>
      </div>
    );
  }
  if (!role) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={ShieldCheck}>{t("companyPeople.roles.notFound")}</EmptyState>
      </div>
    );
  }
  const own = session.user.userType === 4 && session.user.roleId === role.id;
  const count = people ? (countByRole(people)[role.id] ?? 0) : null;
  const canEdit = !own && canPanelAccess(viewer, peopleAccess.roleEdit);
  const shownIds = new Set((groups ?? []).flatMap((group) => group.items.map((item) => item.id)));
  return (
    <div className="flex flex-col">
      {backLink}
      <PageHeader
        title={t("companyPeople.roles.editTitle", { name: role.name })}
        description={count === null ? t("companyPeople.roles.editIntro") : t("companyPeople.roles.peopleWith", { count })}
      />
      <div className="flex flex-col gap-6">
        {own ? <Notice>{t("companyPeople.roles.ownRole")}</Notice> : null}
        {!own ? (
          <RoleManage
            role={{ id: role.id, name: role.name, active: role.active }}
            listHref={back}
            people={count}
            can={{ toggle: canPanelAccess(viewer, peopleAccess.roleEdit), delete: canPanelAccess(viewer, peopleAccess.roleDelete) }}
          />
        ) : null}
        {canEdit ? (
          !role.active ? (
            <Notice>{t("companyPeople.roles.offEdit")}</Notice>
          ) : groups ? (
            <RoleForm
              role={{ id: role.id, name: role.name, permissionIds: role.permissionIds.filter((permission) => shownIds.has(permission)) }}
              groups={groups}
              backHref={back}
              addAction={addCompanyRole}
              updateAction={updateCompanyRole}
            />
          ) : (
            <CatalogueProblem />
          )
        ) : null}
      </div>
    </div>
  );
}
