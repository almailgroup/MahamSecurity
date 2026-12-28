"use client";

import { Eye, Pencil, Users } from "lucide-react";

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

import { OnOffBadge, PeopleLink } from "./parts";

/**
 * Employees of the company (or, in the Site panel, of the signed-in site): search, status,
 * employee type, site and "papers expired" in the address; Open and Edit on each row.
 */
export function EmployeeList({
  rows,
  meta,
  filters,
  types,
  sites,
  openBase,
  editBase,
  addHref,
  totalPages,
  zone,
}: {
  rows: Employee[];
  meta: PageMeta;
  filters: ListState & { type: string; site: string; expired: boolean };
  types: Option[];
  /** Empty in the Site panel: the server lists the signed-in site's employees only. */
  sites: Option[];
  openBase: string | null;
  editBase: string | null;
  addHref: string | null;
  totalPages: number;
  /** The company's time zone, for days. */
  zone: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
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

  const open: RowAction<Employee> | null = openBase
    ? {
        label: t("common.open"),
        icon: Eye,
        accessibleLabel: (row) => t("companyPeople.employees.openLabel", { name: row.name }),
        href: (row) => `${openBase}/${row.id}?from=${back}`,
      }
    : null;
  const edit: RowAction<Employee> | null = editBase
    ? {
        label: t("companyPeople.edit"),
        icon: Pencil,
        variant: "ghost",
        accessibleLabel: (row) => t("companyPeople.employees.editLabel", { name: row.name }),
        href: (row) => `${editBase}/${row.id}/edit?from=${back}`,
      }
    : null;
  const actions = (open && edit ? [open, edit] : open ? [open] : edit ? [edit] : []) as
    | [RowAction<Employee>]
    | [RowAction<Employee>, RowAction<Employee>]
    | [];

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companyPeople.filters.label")}
        active={filtered}
        onClear={clear}
        summary={list.pending ? t("common.loading") : t("companyPeople.employees.results", { count: meta.total })}
        chips={
          <Checkbox
            label={t("companyPeople.employees.expired")}
            checked={list.shown.expired}
            onChange={(event) => list.go({ expired: event.target.checked })}
          />
        }
      >
        <DebouncedSearch
          label={t("companyPeople.filters.search")}
          help={t("companyPeople.employees.searchHelp")}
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
        {types.length > 0 ? (
          <Select
            label={t("companyPeople.employees.type")}
            value={list.shown.type}
            onChange={(event) => list.go({ type: event.target.value })}
            options={[{ value: "", label: t("companyPeople.employees.allTypes") }, ...types]}
          />
        ) : null}
        {sites.length > 0 ? (
          <Select
            label={t("companyPeople.employees.site")}
            value={list.shown.site}
            onChange={(event) => list.go({ site: event.target.value })}
            options={[{ value: "", label: t("companyPeople.employees.allSites") }, ...sites]}
          />
        ) : null}
        <PageSizeSelect label={t("companyPeople.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          action={
            filtered ? (
              <Button variant="secondary" size="lg" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : addHref ? (
              <PeopleLink href={addHref} icon="add">
                {t("companyPeople.employees.add")}
              </PeopleLink>
            ) : null
          }
        >
          {filtered ? t("companyPeople.employees.filtered") : t("companyPeople.employees.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companyPeople.pages.employees")}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("companyPeople.employees.name"),
              primary: true,
              cell: (row) => (
                <span className="flex min-w-0 flex-col md:min-w-52">
                  <span className="break-words">{row.name}</span>
                  {row.email ? (
                    <span dir="ltr" className="text-caption font-normal break-words text-fg-muted">
                      {row.email}
                    </span>
                  ) : null}
                </span>
              ),
            },
            { key: "number", header: t("companyPeople.employees.number"), nowrap: true, cell: (row) => <bdi>{row.number}</bdi> },
            { key: "mobile", header: t("companyPeople.employees.mobile"), nowrap: true, cell: (row) => <bdi dir="ltr">{row.mobile}</bdi> },
            { key: "type", header: t("companyPeople.employees.type"), cell: (row) => row.type || "—" },
            { key: "site", header: t("companyPeople.employees.site"), cell: (row) => row.site || t("companyPeople.form.noSite") },
            { key: "joined", header: t("companyPeople.employees.joined"), nowrap: true, cell: (row) => formatDay(row.joinDate, intlLocale, zone) },
            {
              key: "status",
              header: t("companyPeople.filters.status"),
              cell: (row) => (
                <span className="flex flex-col items-start gap-1">
                  <OnOffBadge active={row.active} />
                  {row.documentsExpired ? <StatusBadge tone="danger">{t("companyPeople.employees.papersExpired")}</StatusBadge> : null}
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
