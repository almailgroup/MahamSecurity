import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import type { SearchParams } from "@/lib/companies/list";
import { readShiftFilters, shiftQuery } from "@/lib/time/filters";
import { toShift } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { loadSiteOptions } from "@/server/time/load";
import { timePage } from "@/server/time/page";

import { listOf, LoadFailed } from "./page-parts";
import { ShiftsView } from "./shifts";

/** GET /shifting/shift-list (Company: all sites; Site management: its own site, read only). */
export async function ShiftsPage({ id, searchParams }: { id: "companyShifts" | "siteShifts"; searchParams: Promise<SearchParams> }) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readShiftFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites] = await Promise.all([
    pageApi<unknown>("/shifting/shift-list", { query: shiftQuery({ ...filters, site: company ? filters.site : "" }) }),
    company ? loadSiteOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("time.pages.shifts")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, toShift);
  return (
    <ShiftsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      site={company ? undefined : page.session.user.name}
      can={{ add: page.can("shiftAdd"), edit: page.can("shiftEdit"), remove: page.can("shiftDelete") }}
    />
  );
}
