import { RetryError } from "@/components/companies/retry-error";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { panelMetadata } from "@/components/panel/panel-metadata";
import { EmployeeTypes } from "@/components/people/employee-types";
import { peopleAccess } from "@/config/company-people";
import { canPanelAccess } from "@/config/company-panel";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { pageCount, readListState, type SearchParams } from "@/lib/companies/list";
import { requirePanelPage } from "@/server/panel";
import { loadEmployeeTypes } from "@/server/people";

export const generateMetadata = panelMetadata("companyEmployeeTypes");

/** Employee types (inventory §4.6). */
export default async function EmployeeTypesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requirePanelPage("companyEmployeeTypes");
  if (!access.allowed) return <PanelNoAccess panel="company" missing={access.missing} />;
  const { viewer } = access;
  const { t } = await getI18n();
  const filters = readListState(await searchParams);
  const list = await loadEmployeeTypes(filters);
  return (
    <EmployeeTypes
      rows={list.ok ? list.rows : []}
      meta={list.ok ? list.meta : { total: 0, page: 1, limit: filters.limit }}
      filters={filters}
      totalPages={list.ok ? pageCount(list.meta.total, list.meta.limit) : 1}
      can={{
        add: canPanelAccess(viewer, peopleAccess.employeeTypeAdd),
        edit: canPanelAccess(viewer, peopleAccess.employeeTypeEdit),
        delete: canPanelAccess(viewer, peopleAccess.employeeTypeDelete),
      }}
      loadError={list.ok ? null : <RetryError>{errorText(list.error, t)}</RetryError>}
    />
  );
}
