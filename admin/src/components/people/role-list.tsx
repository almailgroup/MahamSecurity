"use client";

import { Pencil, ShieldCheck } from "lucide-react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { PageMeta } from "@/lib/companies/list";

import { OnOffBadge, PeopleLink } from "./parts";

export type CompanyRoleRow = {
  id: string;
  name: string;
  active: boolean;
  summary: string;
  /** null when the staff list could not be read or may not be seen. */
  people: number | null;
  /** The signed-in staff member's own role: they cannot change it. */
  own: boolean;
};

/** The company's roles: what each allows in one sentence, how many staff have it, on or off. */
export function CompanyRoleList({
  rows,
  meta,
  filters,
  base,
  canOpen,
  addHref,
  totalPages,
}: {
  rows: CompanyRoleRow[];
  meta: PageMeta;
  filters: { search: string; status: "" | "active" | "off"; page: number; limit: number };
  base: string;
  canOpen: boolean;
  addHref: string | null;
  totalPages: number;
}) {
  const { t, formatNumber } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.search || filters.status);
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const clear = () => list.go({ search: "", status: "" });

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companyPeople.filters.label")}
        active={filtered}
        onClear={clear}
        summary={list.pending ? t("common.loading") : t("companyPeople.roles.results", { count: meta.total })}
      >
        <DebouncedSearch label={t("companyPeople.filters.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("companyPeople.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as "" | "active" | "off" })}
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
          icon={ShieldCheck}
          action={
            filtered ? (
              <Button variant="secondary" size="lg" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : addHref ? (
              <PeopleLink href={addHref} icon="add">
                {t("companyPeople.roles.add")}
              </PeopleLink>
            ) : null
          }
        >
          {filtered ? t("companyPeople.roles.filtered") : t("companyPeople.roles.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companyPeople.pages.roles")}
          actions={
            canOpen
              ? [
                  {
                    label: t("companyPeople.roles.open"),
                    icon: Pencil,
                    accessibleLabel: (row) => t("companyPeople.roles.openLabel", { name: row.name }),
                    href: (row) => `${base}/${row.id}?from=${back}`,
                  },
                ]
              : []
          }
          columns={[
            {
              key: "name",
              header: t("companyPeople.roles.name"),
              primary: true,
              cell: (row) => (
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="break-words">
                    {row.name}
                    {row.own ? <span className="text-fg-muted"> {t("companyPeople.roles.yours")}</span> : null}
                  </span>
                  <span className="text-caption font-normal text-fg-muted">{row.summary}</span>
                </span>
              ),
            },
            {
              key: "people",
              header: t("companyPeople.roles.people"),
              nowrap: true,
              cell: (row) => (row.people === null ? "" : formatNumber(row.people)),
            },
            { key: "status", header: t("companyPeople.filters.status"), cell: (row) => <OnOffBadge active={row.active} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
