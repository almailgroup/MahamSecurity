import { PageHeader } from "@/components/ui/page-header";
import { RetryError } from "@/components/companies/retry-error";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess, type PanelName } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { safeZone } from "@/lib/companies/dates";
import { firstParam, isObjectId, pageCount, readListState, type SearchParams } from "@/lib/companies/list";
import { loadEmployeeFilterChoices, loadEmployeeList } from "@/server/people";
import { requirePanelPage } from "@/server/panel";

import { EmployeeList } from "./employee-list";
import { PeopleLink } from "./parts";

/** The Employees page of either panel (Server Component). Site management only looks. */
export async function EmployeesScreen({ panel, searchParams }: { panel: PanelName; searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage(panel === "company" ? "companyEmployees" : "siteEmployees");
  if (!access.allowed) return <PanelNoAccess panel={panel} missing={access.missing} />;
  const { viewer, session } = access;
  const { t, locale } = await getI18n();
  const query = await searchParams;
  const state = readListState(query);
  const type = firstParam(query.type);
  const site = firstParam(query.site);
  const filters = {
    ...state,
    type: isObjectId(type) ? type : "",
    site: panel === "company" && isObjectId(site) ? site : "",
    expired: firstParam(query.expired) === "true",
  };
  const [list, choices] = await Promise.all([loadEmployeeList(filters), loadEmployeeFilterChoices(panel)]);
  const base = localizePath(locale, panel === "company" ? "/company/employees" : "/site/employees");
  const can = {
    open: canPanelAccess(viewer, peopleAccess.employeeView, panel),
    edit: panel === "company" && canPanelAccess(viewer, peopleAccess.employeeEdit, panel),
    add: panel === "company" && canPanelAccess(viewer, peopleAccess.employeeAdd, panel),
  };
  const addHref = can.add ? `${base}/new` : null;

  return (
    <div className="flex flex-col">
      <PageHeader
        title={t("companyPeople.pages.employees")}
        description={panel === "company" ? t("companyPeople.employees.intro") : t("companyPeople.employees.siteIntro")}
        note={list.ok ? t("companyPeople.employees.count", { count: list.meta.total }) : undefined}
        action={
          addHref ? (
            <PeopleLink href={addHref} icon="add">
              {t("companyPeople.employees.add")}
            </PeopleLink>
          ) : null
        }
      />
      {list.ok ? (
        <EmployeeList
          rows={list.rows}
          meta={list.meta}
          filters={filters}
          types={choices.types}
          sites={panel === "company" ? choices.sites : []}
          openBase={can.open ? base : null}
          editBase={can.edit ? base : null}
          addHref={addHref}
          totalPages={pageCount(list.meta.total, list.meta.limit)}
          zone={safeZone(session.user.attendanceTimezone)}
        />
      ) : (
        <RetryError>{errorText(list.error, t)}</RetryError>
      )}
    </div>
  );
}
