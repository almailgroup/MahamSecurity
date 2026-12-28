"use client";

import { ClipboardList } from "lucide-react";

import { PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { ExportButtons } from "@/components/comms/export-buttons";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import { formatDay, formatTime } from "@/lib/time/format";
import { ATTENDANCE_STATUSES, type AttendanceFilters } from "@/lib/time/filters";
import { dayLabel } from "@/lib/time/labels";
import type { AttendanceDay, Option } from "@/lib/time/model";
import { exportAttendance } from "@/server/actions/time-attendance";

import { DateRange, SiteFilter, Status } from "./parts";
import { WorkforceSelect } from "./scheduling";

/** Daily attendance (GET /attendance/daily-attendance/list); with no days chosen the server shows the last 30 days. */
export function AttendanceView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  people,
  base,
  zone,
  today,
  site,
}: {
  rows: AttendanceDay[];
  total: number;
  totalPages: number;
  filters: AttendanceFilters;
  sites: Option[] | null;
  people: Option[] | null;
  base: string;
  zone: string;
  today: string;
  site?: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    from: filters.from,
    to: filters.to,
    site: filters.site,
    person: filters.person,
    status: filters.status,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.from || filters.to || filters.site || filters.person || filters.status);
  const clear = () => list.go({ from: "", to: "", site: "", person: "", status: "" });
  const supervisor = filters.workforce === "supervisor";
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<AttendanceDay>] = [
    {
      label: t("time.common.open"),
      accessibleLabel: (row) => t("time.attendance.openLabel", { name: row.person.name, date: formatDay(row.date, intlLocale) }),
      href: (row) => `${base}/${row.id}?from=${back}`,
    },
  ];
  const firstIn = (row: AttendanceDay) => row.sessions.find((session) => session.checkIn)?.checkIn ?? "";
  const lastOut = (row: AttendanceDay) => [...row.sessions].reverse().find((session) => session.checkOut)?.checkOut ?? "";
  const exportFilters = Object.fromEntries(Object.entries(list.shown).map(([key, value]) => [key, value === null || value === undefined ? "" : String(value)]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("time.pages.attendance")}
        description={site ? t("time.attendance.siteIntro", { site }) : t("time.attendance.intro")}
        note={filters.from === today && filters.to === today ? t("time.attendance.todayNote") : undefined}
      />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce, person: "" })} />
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(changes) => list.go(changes)} />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        {people ? (
          <Select
            label={supervisor ? t("time.common.supervisor") : t("time.common.employee")}
            value={list.shown.person}
            onChange={(event) => list.go({ person: event.target.value })}
            options={[{ value: "", label: supervisor ? t("time.attendance.allSupervisors") : t("time.attendance.allEmployees") }, ...people]}
          />
        ) : null}
        <Select
          label={t("time.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as AttendanceFilters["status"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...ATTENDANCE_STATUSES.map((status) => ({ value: status, label: t(`time.attendance.filter.${status}`) }))]}
        />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-fg-muted">{filters.from || filters.to ? t("time.attendance.rangeChosen") : t("time.attendance.lastDays")}</p>
        <ExportButtons onExport={(format) => exportAttendance({ format, filters: exportFilters })} />
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.attendance.filtered") : t("time.attendance.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("time.pages.attendance")}
          actions={actions}
          columns={[
            { key: "person", header: supervisor ? t("time.common.supervisor") : t("time.common.employee"), primary: true, cell: (row) => <bdi>{row.person.name}</bdi> },
            { key: "date", header: t("time.common.day"), nowrap: true, cell: (row) => formatDay(row.date, intlLocale) },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
            { key: "in", header: t("time.attendance.checkIn"), nowrap: true, cell: (row) => (firstIn(row) ? formatTime(firstIn(row), intlLocale, zone) : "—") },
            { key: "out", header: t("time.attendance.checkOut"), nowrap: true, cell: (row) => (lastOut(row) ? formatTime(lastOut(row), intlLocale, zone) : "—") },
            { key: "status", header: t("time.filters.status"), cell: (row) => <Status label={dayLabel(row.status, row.weekOff)} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
