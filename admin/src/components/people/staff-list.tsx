"use client";

import { Eye, IdCard, Pencil } from "lucide-react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { PageMeta } from "@/lib/companies/list";
import type { SubAdminRow } from "@/lib/team/sub-admins";

import { OnOffBadge, PeopleLink } from "./parts";

/** Staff accounts (inventory §6.3, the old "Member list"). */
export function StaffList({
  rows,
  meta,
  filters,
  selfId,
  openBase,
  editBase,
  addHref,
  totalPages,
}: {
  rows: SubAdminRow[];
  meta: PageMeta;
  filters: { search: string; status: "" | "active" | "off"; page: number; limit: number };
  /** The signed-in staff member (their row says "you"; their role and status are kept). */
  selfId: string;
  openBase: string;
  editBase: string | null;
  addHref: string | null;
  totalPages: number;
}) {
  const { t } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.search || filters.status);
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const clear = () => list.go({ search: "", status: "" });
  const open: RowAction<SubAdminRow> = {
    label: t("common.open"),
    icon: Eye,
    accessibleLabel: (row) => t("companyPeople.staff.openLabel", { name: row.name }),
    href: (row) => `${openBase}/${row.id}?from=${back}`,
  };
  const actions: [RowAction<SubAdminRow>] | [RowAction<SubAdminRow>, RowAction<SubAdminRow>] = editBase
    ? [
        open,
        {
          label: t("companyPeople.edit"),
          icon: Pencil,
          variant: "ghost",
          accessibleLabel: (row) => t("companyPeople.staff.editLabel", { name: row.name }),
          href: (row) => `${editBase}/${row.id}/edit?from=${back}`,
        },
      ]
    : [open];

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companyPeople.filters.label")}
        active={filtered}
        onClear={clear}
        summary={list.pending ? t("common.loading") : t("companyPeople.staff.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("companyPeople.filters.search")}
          help={t("companyPeople.staff.searchHelp")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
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
          icon={IdCard}
          action={
            filtered ? (
              <Button variant="secondary" size="lg" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : addHref ? (
              <PeopleLink href={addHref} icon="add">
                {t("companyPeople.staff.add")}
              </PeopleLink>
            ) : null
          }
        >
          {filtered ? t("companyPeople.staff.filtered") : t("companyPeople.staff.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companyPeople.pages.staff")}
          actions={actions}
          columns={[
            {
              key: "name",
              header: t("companyPeople.employees.name"),
              primary: true,
              cell: (row) => (
                <span className="flex min-w-0 flex-col md:min-w-52">
                  <span className="break-words">
                    {row.name}
                    {row.id === selfId ? <span className="text-fg-muted"> {t("companyPeople.staff.you")}</span> : null}
                  </span>
                  <span dir="ltr" className="text-caption font-normal break-words text-fg-muted">
                    {row.email}
                  </span>
                </span>
              ),
            },
            { key: "mobile", header: t("companyPeople.employees.mobile"), nowrap: true, cell: (row) => <bdi dir="ltr">{row.mobile}</bdi> },
            { key: "role", header: t("companyPeople.staff.role"), cell: (row) => row.roleName || t("companyPeople.staff.noRole") },
            { key: "status", header: t("companyPeople.filters.status"), cell: (row) => <OnOffBadge active={row.active} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
