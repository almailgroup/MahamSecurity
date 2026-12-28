import { IdCard } from "lucide-react";

import { RetryError } from "@/components/companies/retry-error";
import { DetailList } from "@/components/companies/detail-list";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import type { Translator } from "@/i18n/translate";
import { firstParam, isObjectId, pageCount, readLimit, readPage, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { roleSummaryText } from "@/lib/team/role-summary-text";
import { cleanSearch } from "@/lib/team/list-params";
import { readStatusFilter } from "@/lib/team/sub-admins";
import { requirePanelPage, requirePanelRule } from "@/server/panel";
import { loadCompanyPermissionSections } from "@/server/people";
import { findSubAdmin, loadAllRoles, loadRoleSummaries, loadSubAdminPage } from "@/server/team";

import { OnOffBadge, PeopleLink } from "./parts";
import { StaffForm, type StaffRoleChoice } from "./staff-form";
import { StaffList } from "./staff-list";
import { StaffManage } from "./staff-manage";

/** Every company role with one sentence about what it allows (roles that are on first). */
async function loadCompanyRoleChoices(i18n: Pick<Translator, "t" | "intlLocale">): Promise<StaffRoleChoice[] | null> {
  const [roles, groups] = await Promise.all([loadAllRoles(), loadCompanyPermissionSections()]);
  if (!roles) return null;
  const summaries = await loadRoleSummaries(
    roles.map((role) => role.id),
    groups,
  );
  const collator = new Intl.Collator(i18n.intlLocale, { sensitivity: "base", numeric: true });
  return roles
    .map((role) => ({ id: role.id, name: role.name, active: role.active, summary: roleSummaryText(summaries[role.id] ?? null, i18n.t, i18n.intlLocale) }))
    .sort((a, b) => Number(b.active) - Number(a.active) || collator.compare(a.name, b.name));
}

/** Staff accounts (inventory §6.3). */
export async function StaffScreen({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage("companyStaff");
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer, session } = access;
  const { t, locale } = await getI18n();
  const query = await searchParams;
  const filters = {
    search: cleanSearch(firstParam(query.search)),
    status: readStatusFilter(firstParam(query.status)),
    page: readPage(firstParam(query.page)),
    limit: readLimit(firstParam(query.limit)),
  };
  const list = await loadSubAdminPage(filters);
  const base = localizePath(locale, "/company/staff");
  const addHref = canPanelAccess(viewer, peopleAccess.staffAdd) ? `${base}/new` : null;
  return (
    <div className="flex flex-col">
      <PageHeader
        title={t("companyPeople.pages.staff")}
        description={t("companyPeople.staff.intro")}
        note={list ? t("companyPeople.staff.count", { count: list.meta.total }) : undefined}
        action={
          addHref ? (
            <PeopleLink href={addHref} icon="add">
              {t("companyPeople.staff.add")}
            </PeopleLink>
          ) : null
        }
      />
      {list ? (
        <StaffList
          rows={list.rows}
          meta={list.meta}
          filters={filters}
          selfId={session.user.id}
          openBase={base}
          editBase={canPanelAccess(viewer, peopleAccess.staffEdit) ? base : null}
          addHref={addHref}
          totalPages={pageCount(list.meta.total, list.meta.limit)}
        />
      ) : (
        <RetryError>{t("companyPeople.staff.loadFailed")}</RetryError>
      )}
    </div>
  );
}

/** One staff account. */
export async function StaffDetailsScreen({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage("companyStaff");
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer, session } = access;
  const { id } = await params;
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const base = localizePath(locale, "/company/staff");
  const back = safeReturnPath(firstParam((await searchParams).from), base);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companyPeople.staff.back")}
    </PeopleLink>
  );
  const person = isObjectId(id) ? await findSubAdmin(id) : null;
  if (person === undefined) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{t("companyPeople.staff.loadFailed")}</RetryError>
      </div>
    );
  }
  if (!person) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={IdCard}>{t("companyPeople.staff.notFound")}</EmptyState>
      </div>
    );
  }
  const self = person.id === session.user.id;
  const [roles] = await Promise.all([person.roleId ? loadCompanyRoleChoices(i18n) : Promise.resolve(null)]);
  const role = roles?.find((entry) => entry.id === person.roleId);
  return (
    <div className="flex flex-col">
      {backLink}
      <header className="mb-6 flex flex-col gap-2">
        <h1 className="text-title font-bold break-words text-fg">{person.name}</h1>
        <p className="text-body text-fg-muted">{self ? t("companyPeople.staff.yourAccount") : t("companyPeople.staff.one")}</p>
        <div className="flex flex-wrap gap-2">
          <OnOffBadge active={person.active} />
        </div>
      </header>
      <div className="flex flex-col gap-6">
        <StaffManage
          person={{ id: person.id, name: person.name, email: person.email, active: person.active }}
          editHref={canPanelAccess(viewer, peopleAccess.staffEdit) ? `${base}/${person.id}/edit?from=${encodeURIComponent(back)}` : null}
          listHref={back}
          can={{
            toggle: !self && canPanelAccess(viewer, peopleAccess.staffEdit),
            password: !self && canPanelAccess(viewer, peopleAccess.staffPassword),
            delete: !self && canPanelAccess(viewer, peopleAccess.staffDelete),
          }}
        />
        <Section title={t("companyPeople.staff.detailsTitle")}>
          <DetailList
            empty={t("companies.notSet")}
            items={[
              { label: t("companyPeople.form.name"), value: person.name },
              { label: t("companyPeople.form.email"), value: person.email, ltr: true },
              { label: t("companyPeople.form.mobile"), value: person.mobile, ltr: true },
              { label: t("companyPeople.staff.role"), value: person.roleName || t("companyPeople.staff.noRole") },
              { label: t("companyPeople.staff.allows"), value: role?.summary ?? "" },
            ]}
          />
          {self ? <p className="text-body text-fg-muted">{t("companyPeople.staff.selfNote")}</p> : null}
        </Section>
      </div>
    </div>
  );
}

/** Add or edit a staff account. */
export async function StaffFormScreen({ id, searchParams }: { id?: string; searchParams: Promise<SearchParams> }) {
  const adding = id === undefined;
  const access = await requirePanelRule("company", adding ? peopleAccess.staffAdd : peopleAccess.staffEdit);
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer, session } = access;
  const i18n = await getI18n();
  const { t, locale } = i18n;
  const base = localizePath(locale, "/company/staff");
  const back = safeReturnPath(firstParam((await searchParams).from), adding ? base : `${base}/${id}`);
  const backLink = (
    <PeopleLink href={back} icon="back" variant="ghost" size="md" className="mb-4 self-start">
      {t("companyPeople.staff.back")}
    </PeopleLink>
  );
  const [person, roles] = await Promise.all([
    adding ? Promise.resolve(null) : isObjectId(id) ? findSubAdmin(id) : Promise.resolve(null),
    loadCompanyRoleChoices(i18n),
  ]);
  if (!adding && person === undefined) {
    return (
      <div className="flex flex-col">
        {backLink}
        <RetryError>{t("companyPeople.staff.loadFailed")}</RetryError>
      </div>
    );
  }
  if (!adding && !person) {
    return (
      <div className="flex flex-col">
        {backLink}
        <EmptyState icon={IdCard}>{t("companyPeople.staff.notFound")}</EmptyState>
      </div>
    );
  }
  const self = Boolean(person && person.id === session.user.id);
  return (
    <div className="flex flex-col">
      {backLink}
      <PageHeader
        title={adding ? t("companyPeople.staff.addTitle") : t("companyPeople.staff.editTitle")}
        description={adding ? t("companyPeople.staff.addIntro") : t("companyPeople.form.editIntro")}
      />
      <StaffForm
        person={person ?? undefined}
        roles={roles}
        self={self}
        backHref={back}
        createRoleHref={canPanelAccess(viewer, peopleAccess.roleAdd) ? localizePath(locale, "/company/roles/new") : null}
      />
    </div>
  );
}
