"use client";

import { MapPin } from "lucide-react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import { formatDay } from "@/lib/companies/format";
import type { ListState, PageMeta, StatusFilter } from "@/lib/companies/list";
import type { Site } from "@/lib/companies/model";

import { ActiveBadge } from "./employee-list";

/** A company's sites, read only: search, status and paging. */
export function SiteList({
  rows,
  meta,
  filters,
  from,
  companyName,
  openBase,
  totalPages,
}: {
  rows: Site[];
  meta: PageMeta;
  filters: ListState;
  from: string;
  companyName: string;
  openBase: string | null;
  here?: string;
  totalPages: number;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    tab: "sites",
    from,
    search: filters.search,
    status: filters.status,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.status);
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const clear = () => list.go({ search: "", status: "" });

  const actions: [RowAction<Site>] | [] = openBase
    ? [
        {
          label: t("common.open"),
          accessibleLabel: (row) => t("companies.sites.openLabel", { name: row.name }),
          href: (row) => `${openBase}/${row.id}?from=${back}`,
        },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companies.sites.filters")}
        active={filtered}
        onClear={clear}
        summary={list.pending ? t("common.loading") : t("companies.sites.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("companies.filters.search")}
          help={t("companies.sites.searchHelp")}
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
        <PageSizeSelect
          label={t("companies.filters.pageSize")}
          value={list.shown.limit}
          onChange={(limit) => list.go({ limit })}
        />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          icon={MapPin}
          action={
            filtered ? (
              <Button variant="secondary" size="lg" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("companies.sites.filtered") : t("companies.sites.empty", { name: companyName })}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companies.sites.caption", { name: companyName })}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("companies.sites.name"),
              primary: true,
              cell: (row) => <span className="break-words">{row.name}</span>,
            },
            {
              key: "address",
              header: t("companies.sites.address"),
              cell: (row) => row.address || t("companies.notSet"),
            },
            {
              key: "radius",
              header: t("companies.sites.radius"),
              nowrap: true,
              cell: (row) =>
                row.radius === null
                  ? t("companies.notSet")
                  : t("companies.site.radiusValue", { value: row.radius.toLocaleString(intlLocale) }),
            },
            {
              key: "added",
              header: t("companies.sites.added"),
              nowrap: true,
              cell: (row) => formatDay(row.createdAt, intlLocale),
            },
            {
              key: "status",
              header: t("companies.filters.status"),
              cell: (row) => <ActiveBadge active={row.active} />,
            },
          ]}
        />
      )}

      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
