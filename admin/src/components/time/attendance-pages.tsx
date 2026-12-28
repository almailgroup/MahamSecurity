import { ClipboardList } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { formatDay } from "@/lib/time/format";
import { firstParam, isObjectId, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { attendanceQuery, readAttendanceFilters } from "@/lib/time/filters";
import { toAttendanceDay } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { loadPeopleOptions, loadSiteOptions } from "@/server/time/load";
import { timePage } from "@/server/time/page";

import { AttendanceView } from "./attendance";
import { AttendanceDayView } from "./attendance-day";
import { listOf, LoadFailed } from "./page-parts";

type Id = "companyAttendance" | "siteAttendance";

export async function AttendancePage({ id, searchParams }: { id: Id; searchParams: Promise<SearchParams> }) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readAttendanceFilters(await searchParams, page.today);
  const company = page.panel === "company";
  const [result, sites, people] = await Promise.all([
    pageApi<unknown>("/attendance/daily-attendance/list", { query: attendanceQuery(filters, page.panel) }),
    company ? loadSiteOptions() : Promise.resolve(null),
    company ? loadPeopleOptions(filters.workforce) : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("time.pages.attendance")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toAttendanceDay(row, page.zone, page.imageBase));
  return (
    <AttendanceView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      people={people}
      base={page.base}
      zone={page.zone}
      today={page.today}
      site={company ? undefined : page.session.user.name}
    />
  );
}

/**
 * One day (GET /attendance/daily-attendance/get-one). The server checks neither a permission nor the
 * site there, so this page checks `attendance_list` and, for site management, that the day is at its site.
 */
export async function AttendanceDayPage({ id, params, searchParams }: { id: Id; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t, intlLocale } = await getI18n();
  const { id: dayId } = await params;
  const query = await searchParams;
  const back = safeReturnPath(firstParam(query.from), page.base);
  const backLink = (
    <AreaLink href={back} icon="back" variant="secondary" size="md">
      {t("time.attendance.back")}
    </AreaLink>
  );
  const result = isObjectId(dayId) ? await pageApi<unknown>("/attendance/daily-attendance/get-one", { query: { attendanceId: dayId } }) : null;
  if (result && !result.ok && result.error.kind !== "message") {
    return <LoadFailed title={t("time.attendance.dayTitle")} message={errorText(result.error, t)} action={backLink} />;
  }
  const day = result?.ok && result.data ? toAttendanceDay(result.data, page.zone, page.imageBase) : null;
  if (!day || !day.id || (page.panel === "site" && day.site?.id !== page.ownSite)) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("time.attendance.dayTitle")} action={backLink} />
        <EmptyState icon={ClipboardList}>{t("time.attendance.notFound")}</EmptyState>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={day.person.name || t("time.attendance.dayTitle")} description={formatDay(day.date, intlLocale)} action={backLink} />
      <AttendanceDayView day={day} zone={page.zone} today={page.today} can={{ edit: page.can("attendanceEdit"), remove: page.can("attendanceDelete") }} />
    </div>
  );
}
