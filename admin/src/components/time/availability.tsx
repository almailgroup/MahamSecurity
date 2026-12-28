"use client";

import { CalendarClock } from "lucide-react";

import { AreaLink } from "@/components/companies/area-link";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge, type StatusTone } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import { listHref } from "@/lib/companies/list";
import { AVAILABILITY_DAYS, type AvailabilityFilters, type AvailabilityView } from "@/lib/time/filters";
import { formatDays } from "@/lib/time/format";
import type { Availability, AvailabilityStatus, SiteGap } from "@/lib/time/model";

import { WorkforceSelect } from "./scheduling";

const TONES: Record<AvailabilityStatus, StatusTone> = { expiring: "pending", upcoming: "info", free: "success", gap: "progress" };

/**
 * Who is free or about to be (GET /scheduling/employee-availability), and the sites with no one
 * scheduled (GET /dashboard/sites-without-assigned-guard and /dashboard/unassigned-site-managements).
 */
export function AvailabilityViewList({
  view,
  people,
  gaps,
  total,
  totalPages,
  filters,
  base,
  schedulingHref,
  canAdd,
}: {
  view: AvailabilityView;
  people: Availability[];
  gaps: SiteGap[];
  total: number;
  totalPages: number;
  filters: AvailabilityFilters;
  base: string;
  schedulingHref: string | null;
  canAdd: boolean;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    view: view === "people" ? "" : view,
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    search: filters.search,
    days: filters.days,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.days);
  const clear = () => list.go({ search: "", days: "" });
  const supervisor = filters.workforce === "supervisor";
  const workforceQuery = supervisor ? "supervisor" : "";
  const views: { id: AvailabilityView; label: string }[] = [
    { id: "people", label: t("time.availability.people") },
    { id: "noEmployee", label: t("time.availability.noEmployee") },
    { id: "noSupervisor", label: t("time.availability.noSupervisor") },
  ];
  const personActions: [RowAction<Availability>] | [] = schedulingHref
    ? [
        {
          label: t("time.availability.schedules"),
          accessibleLabel: (row) => t("time.availability.schedulesLabel", { name: row.name }),
          href: (row) => listHref(schedulingHref, { search: row.name, workforce: workforceQuery }),
        },
      ]
    : [];
  const gapActions: [RowAction<SiteGap>] | [] =
    canAdd && schedulingHref
      ? [
          {
            label: t("time.scheduling.add"),
            accessibleLabel: (row) => t("time.availability.addLabel", { name: row.name }),
            href: () => listHref(`${schedulingHref}/new`, { workforce: view === "noSupervisor" ? "supervisor" : "" }),
          },
        ]
      : [];

  const statusText = (row: Availability) =>
    row.status === "expiring" && row.daysLeft !== null
      ? t("time.availability.daysLeft", { days: row.daysLeft })
      : row.status === "gap" && row.gapFreeDays !== null
        ? t("time.availability.gapDays", { days: row.gapFreeDays })
        : t(`time.availability.status.${row.status}`);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("time.pages.availability")} description={t("time.availability.intro")} />
      <nav aria-label={t("time.pages.availability")} className="flex flex-wrap gap-2">
        {views.map((entry) => (
          <AreaLink
            key={entry.id}
            href={listHref(base, { view: entry.id === "people" ? "" : entry.id })}
            variant={entry.id === view ? "primary" : "secondary"}
            size="md"
            current={entry.id === view}
          >
            {entry.label}
          </AreaLink>
        ))}
      </nav>
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        {view === "people" ? (
          <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })} />
        ) : null}
        <DebouncedSearch label={view === "people" ? t("time.availability.searchPeople") : t("time.availability.searchSites")} value={filters.search} onSearch={(search) => list.go({ search })} />
        {view === "people" ? (
          <Select
            label={t("time.availability.daysFilter")}
            value={list.shown.days}
            onChange={(event) => list.go({ days: event.target.value as AvailabilityFilters["days"] })}
            options={[
              { value: "", label: t("time.filters.all") },
              ...AVAILABILITY_DAYS.map((day) => ({ value: day, label: day === "free" ? t("time.availability.status.free") : t("time.availability.daysLeft", { days: day }) })),
            ]}
          />
        ) : null}
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {(view === "people" ? people.length : gaps.length) === 0 ? (
        <EmptyState
          icon={CalendarClock}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.availability.filtered") : view === "people" ? t("time.availability.empty") : t("time.availability.noGaps")}
        </EmptyState>
      ) : view === "people" ? (
        <DataList
          rows={people}
          rowKey={(row) => row.id}
          caption={t("time.availability.people")}
          actions={personActions}
          columns={[
            { key: "name", header: supervisor ? t("time.common.supervisor") : t("time.common.employee"), primary: true, cell: (row) => <bdi>{row.name}</bdi> },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site ? <bdi>{row.site}</bdi> : t("time.common.notSet")) },
            { key: "days", header: t("time.availability.current"), cell: (row) => (row.from ? formatDays(row.from, row.to, intlLocale) : t("time.availability.none")) },
            { key: "status", header: t("time.filters.status"), cell: (row) => <StatusBadge tone={TONES[row.status]}>{statusText(row)}</StatusBadge> },
          ]}
        />
      ) : (
        <DataList
          rows={gaps}
          rowKey={(row) => row.id}
          caption={view === "noSupervisor" ? t("time.availability.noSupervisor") : t("time.availability.noEmployee")}
          actions={gapActions}
          columns={[
            { key: "name", header: t("time.common.site"), primary: true, cell: (row) => <bdi>{row.name}</bdi> },
            { key: "email", header: t("time.common.email"), cell: (row) => (row.email ? <bdi dir="ltr">{row.email}</bdi> : t("time.common.notSet")) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
