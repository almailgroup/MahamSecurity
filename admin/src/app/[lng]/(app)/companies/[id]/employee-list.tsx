"use client";

import { Users } from "lucide-react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import { formatDay } from "@/lib/companies/format";
import type { ListState, PageMeta, StatusFilter } from "@/lib/companies/list";
import type { Employee, Option } from "@/lib/companies/model";

export function ActiveBadge({ active }: { active: boolean }) {
  const { t } = useI18n();
  return (
    <StatusBadge tone={active ? "success" : "neutral"}>
      {active ? t("companies.status.active") : t("companies.status.off")}
    </StatusBadge>
  );
}

/** A company's employees, read only: search, status, type, site, "expired documents" and paging. */
export function EmployeeList({
  rows,
  meta,
  filters,
  from,
  companyName,
  types,
  sites,
  openBase,
  totalPages,
}: {
  rows: Employee[];
  meta: PageMeta;
  filters: ListState & { type: string; site: string; expired: boolean };
  /** The company list address the company page came from (kept in every link). */
  from: string;
  companyName: string;
  types: Option[];
  sites: Option[];
  /** Where an employee opens, or null when the role cannot open employees. */
  openBase: string | null;
  here?: string;
  totalPages: number;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    tab: "employees",
    from,
    search: filters.search,
    status: filters.status,
    type: filters.type,
    site: filters.site,
    expired: filters.expired,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.status || filters.type || filters.site || filters.expired);
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const clear = () => list.go({ search: "", status: "", type: "", site: "", expired: false });

  const actions: [RowAction<Employee>] | [] = openBase
    ? [
        {
          label: t("common.open"),
          accessibleLabel: (row) => t("companies.employees.openLabel", { name: row.name }),
          href: (row) => `${openBase}/${row.id}?from=${back}`,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companies.employees.filters")}
        active={filtered}
        onClear={clear}
        summary={list.pending ? t("common.loading") : t("companies.employees.results", { count: meta.total })}
        chips={
          <Checkbox
            label={t("companies.employees.expired")}
            checked={list.shown.expired}
            onChange={(event) => list.go({ expired: event.target.checked })}
          />
        }
      >
        <DebouncedSearch
          label={t("companies.filters.search")}
          help={t("companies.employees.searchHelp")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <Select
          label={t("companies.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as StatusFilter })}
          options={[
            { value: "", label: t("companies.filters.all") },
            { value: "active", label: t("companies.filters.active") },
            { value: "off", label: t("companies.filters.off") },
          ]}
        />
        <Select
          label={t("companies.employees.type")}
          value={list.shown.type}
          onChange={(event) => list.go({ type: event.target.value })}
          options={[{ value: "", label: t("companies.employees.allTypes") }, ...types]}
        />
        <Select
          label={t("companies.employees.site")}
          value={list.shown.site}
          onChange={(event) => list.go({ site: event.target.value })}
          options={[{ value: "", label: t("companies.employees.allSites") }, ...sites]}
        />
        <PageSizeSelect
          label={t("companies.filters.pageSize")}
          value={list.shown.limit}
          onChange={(limit) => list.go({ limit })}
        />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          action={
            filtered ? (
              <Button variant="secondary" size="lg" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("companies.employees.filtered") : t("companies.employees.empty", { name: companyName })}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companies.employees.caption", { name: companyName })}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("companies.employees.name"),
              primary: true,
              cell: (row) => (
                <span className="flex min-w-0 flex-col">
                  <span className="break-words">{row.name}</span>
                  <span dir="ltr" className="text-caption font-normal break-all text-fg-muted">
                    {row.email}
                  </span>
                </span>
              ),
            },
            {
              key: "number",
              header: t("companies.employees.number"),
              nowrap: true,
              cell: (row) => <bdi>{row.number}</bdi>,
            },
            {
              key: "mobile",
              header: t("companies.employees.mobile"),
              nowrap: true,
              cell: (row) => <bdi dir="ltr">{row.mobile}</bdi>,
            },
            { key: "type", header: t("companies.employees.type"), cell: (row) => row.type },
            {
              key: "joined",
              header: t("companies.employees.joined"),
              nowrap: true,
              cell: (row) => formatDay(row.joinDate, intlLocale),
            },
            {
              key: "status",
              header: t("companies.filters.status"),
              cell: (row) => (
                <span className="flex flex-col items-start gap-1">
                  <ActiveBadge active={row.active} />
                  {row.documentsExpired ? (
                    <StatusBadge tone="danger">{t("companies.employees.documentsExpired")}</StatusBadge>
                  ) : null}
                </span>
              ),
            },
          ]}
        />
      )}

      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
