"use client";

import { Eye, Pencil, UserCheck } from "lucide-react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { ListState, PageMeta, StatusFilter } from "@/lib/companies/list";
import type { Option } from "@/lib/companies/model";
import type { SupervisorRow } from "@/lib/people/person-details";

import { OnOffBadge, PeopleLink } from "./parts";

/** Site supervisors (inventory §5.4): search, status and site in the address; Open and Edit. */
export function SupervisorList({
  rows,
  meta,
  filters,
  sites,
  openBase,
  editBase,
  addHref,
  totalPages,
}: {
  rows: SupervisorRow[];
  meta: PageMeta;
  filters: ListState & { site: string };
  /** Empty in the Site panel. */
  sites: Option[];
  openBase: string | null;
  editBase: string | null;
  addHref: string | null;
  totalPages: number;
}) {
  const { t, locale } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, site: filters.site, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.search || filters.status || filters.site);
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const clear = () => list.go({ search: "", status: "", site: "" });

  const open: RowAction<SupervisorRow> | null = openBase
    ? {
        label: t("common.open"),
        icon: Eye,
        accessibleLabel: (row) => t("companyPeople.supervisors.openLabel", { name: row.name }),
        href: (row) => `${openBase}/${row.id}?from=${back}`,
      }
    : null;
  const edit: RowAction<SupervisorRow> | null = editBase
    ? {
        label: t("companyPeople.edit"),
        icon: Pencil,
        variant: "ghost",
        accessibleLabel: (row) => t("companyPeople.supervisors.editLabel", { name: row.name }),
        href: (row) => `${editBase}/${row.id}/edit?from=${back}`,
      }
    : null;
  const actions = (open && edit ? [open, edit] : open ? [open] : edit ? [edit] : []) as
    | [RowAction<SupervisorRow>]
    | [RowAction<SupervisorRow>, RowAction<SupervisorRow>]
    | [];

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companyPeople.filters.label")}
        active={filtered}
        onClear={clear}
        summary={list.pending ? t("common.loading") : t("companyPeople.supervisors.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("companyPeople.filters.search")}
          help={t("companyPeople.supervisors.searchHelp")}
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
          icon={UserCheck}
          action={
            filtered ? (
              <Button variant="secondary" size="lg" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : addHref ? (
              <PeopleLink href={addHref} icon="add">
                {t("companyPeople.supervisors.add")}
              </PeopleLink>
            ) : null
          }
        >
          {filtered ? t("companyPeople.supervisors.filtered") : t("companyPeople.supervisors.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companyPeople.pages.supervisors")}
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
            { key: "number", header: t("companyPeople.supervisors.number"), nowrap: true, cell: (row) => <bdi>{row.number}</bdi> },
            { key: "mobile", header: t("companyPeople.employees.mobile"), nowrap: true, cell: (row) => <bdi dir="ltr">{row.mobile}</bdi> },
            { key: "sites", header: t("companyPeople.details.sites"), cell: (row) => row.sites.join(locale === "ar" ? "، " : ", ") },
            { key: "status", header: t("companyPeople.filters.status"), cell: (row) => <OnOffBadge active={row.active} /> },
          ]}
        />
      )}

      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
