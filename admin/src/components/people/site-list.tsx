"use client";

import { Building2, Eye, Pencil } from "lucide-react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { ListState, PageMeta, StatusFilter } from "@/lib/companies/list";
import type { Site } from "@/lib/companies/model";
import { radiusParts } from "@/lib/people/sites";

import { OnOffBadge, PeopleLink } from "./parts";

/** "300 m" or "1.5 km". */
export function useRadiusText() {
  const { t, formatNumber } = useI18n();
  return (km: number | null) => {
    const parts = radiusParts(km);
    if (!parts) return "";
    return parts.unit === "m" ? t("companyPeople.sites.metres", { value: formatNumber(parts.value) }) : t("companyPeople.sites.kilometres", { value: formatNumber(parts.value) });
  };
}

/** Sites, that is the site management accounts (inventory §5.1). */
export function SiteList({
  rows,
  meta,
  filters,
  openBase,
  editBase,
  addHref,
  totalPages,
}: {
  rows: Site[];
  meta: PageMeta;
  filters: ListState;
  openBase: string | null;
  editBase: string | null;
  addHref: string | null;
  totalPages: number;
}) {
  const { t } = useI18n();
  const radius = useRadiusText();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.search || filters.status);
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const clear = () => list.go({ search: "", status: "" });
  const open: RowAction<Site> | null = openBase
    ? {
        label: t("common.open"),
        icon: Eye,
        accessibleLabel: (row) => t("companyPeople.sites.openLabel", { name: row.name }),
        href: (row) => `${openBase}/${row.id}?from=${back}`,
      }
    : null;
  const edit: RowAction<Site> | null = editBase
    ? {
        label: t("companyPeople.edit"),
        icon: Pencil,
        variant: "ghost",
        accessibleLabel: (row) => t("companyPeople.sites.editLabel", { name: row.name }),
        href: (row) => `${editBase}/${row.id}/edit?from=${back}`,
      }
    : null;
  const actions = (open && edit ? [open, edit] : open ? [open] : edit ? [edit] : []) as
    | [RowAction<Site>]
    | [RowAction<Site>, RowAction<Site>]
    | [];

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companyPeople.filters.label")}
        active={filtered}
        onClear={clear}
        summary={list.pending ? t("common.loading") : t("companyPeople.sites.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("companyPeople.filters.search")}
          help={t("companyPeople.sites.searchHelp")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <Select
          label={t("companyPeople.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as StatusFilter })}
          options={[
            { value: "", label: t("companyPeople.filters.all") },
            { value: "active", label: t("companyPeople.filters.on") },
            { value: "off", label: t("companyPeople.filters.off") },
          ]}
        />
        <PageSizeSelect label={t("companyPeople.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={Building2}
          action={
            filtered ? (
              <Button variant="secondary" size="lg" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : addHref ? (
              <PeopleLink href={addHref} icon="add">
                {t("companyPeople.sites.add")}
              </PeopleLink>
            ) : null
          }
        >
          {filtered ? t("companyPeople.sites.filtered") : t("companyPeople.sites.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companyPeople.pages.sites")}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("companyPeople.sites.name"),
              primary: true,
              cell: (row) => (
                <span className="flex min-w-0 flex-col md:min-w-52">
                  <span className="break-words">{row.name}</span>
                  <span dir="ltr" className="text-caption font-normal break-words text-fg-muted">
                    {row.email}
                  </span>
                </span>
              ),
            },
            { key: "mobile", header: t("companyPeople.employees.mobile"), nowrap: true, cell: (row) => <bdi dir="ltr">{row.mobile}</bdi> },
            { key: "address", header: t("companies.employee.address"), cell: (row) => <span className="break-words">{row.address}</span> },
            { key: "radius", header: t("companyPeople.sites.radius"), nowrap: true, cell: (row) => radius(row.radius) },
            { key: "status", header: t("companyPeople.filters.status"), cell: (row) => <OnOffBadge active={row.active} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
