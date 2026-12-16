import { redirect } from "next/navigation";

import { RetryError } from "@/components/companies/retry-error";
import { IncidentTypeList } from "@/components/content/incident-type-list";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { PageHeader } from "@/components/ui/page-header";
import { canAccess } from "@/config/access";
import { incidentTypeAccess } from "@/config/content-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { listHref, pageCount, readListState, type SearchParams } from "@/lib/companies/list";
import { requireAccess } from "@/server/auth";
import { loadIncidentTypes } from "@/server/content";

export const generateMetadata = pageMetadata("incidentTypes");

/** Incident types: the kinds of incident people choose when they file a report. */
export default async function IncidentTypesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(incidentTypeAccess.list);
  if (!access.allowed) return <NoAccess />;
  const filters = readListState(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, "/incident-types");
  const data = await loadIncidentTypes(filters);
  if (data.ok && data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filters, page: pageCount(data.meta.total, filters.limit) }));
  }

  if (!data.ok) {
    return (
      <>
        <PageHeader title={t("pages.incidentTypes.title")} description={t("pages.incidentTypes.description")} />
        <RetryError>{errorText(data.error, t)}</RetryError>
      </>
    );
  }
  return (
    <IncidentTypeList
      rows={data.rows}
      meta={data.meta}
      filters={filters}
      canAdd={canAccess(access.viewer, incidentTypeAccess.add)}
      canEdit={canAccess(access.viewer, incidentTypeAccess.edit)}
      title={t("pages.incidentTypes.title")}
      description={t("pages.incidentTypes.description")}
    />
  );
}
