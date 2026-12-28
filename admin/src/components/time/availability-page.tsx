import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import type { SearchParams } from "@/lib/companies/list";
import { availabilityQuery, readAvailabilityFilters } from "@/lib/time/filters";
import { toAvailability, toSiteGap } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { timePage } from "@/server/time/page";

import { AvailabilityViewList } from "./availability";
import { listOf, LoadFailed } from "./page-parts";

const PATHS = {
  people: "/scheduling/employee-availability",
  noEmployee: "/dashboard/sites-without-assigned-guard",
  noSupervisor: "/dashboard/unassigned-site-managements",
} as const;

export async function AvailabilityPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await timePage("companyAvailability");
  if (!page.allowed) return <PanelNoAccess panel="company" missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readAvailabilityFilters(await searchParams);
  const result = await pageApi<unknown>(PATHS[filters.view], { query: availabilityQuery(filters) });
  if (!result.ok) return <LoadFailed title={t("time.pages.availability")} message={errorText(result.error, t)} />;
  const people = filters.view === "people" ? listOf(result.data, result.meta, filters, (row) => toAvailability(row, page.zone)) : null;
  const gaps = filters.view === "people" ? null : listOf(result.data, result.meta, filters, toSiteGap);
  const shown = people ?? gaps!;
  return (
    <AvailabilityViewList
      view={filters.view}
      people={people?.rows ?? []}
      gaps={gaps?.rows ?? []}
      total={shown.total}
      totalPages={shown.totalPages}
      filters={filters}
      base={page.base}
      schedulingHref={page.can("scheduling") ? localizePath(page.lang, "/company/scheduling") : null}
      canAdd={page.can("scheduleAdd")}
    />
  );
}
