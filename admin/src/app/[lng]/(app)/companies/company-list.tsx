"use client";

import { Building2, Pencil } from "lucide-react";

import { Avatar } from "@/components/account/avatar";
import { CompanyStatus, ExpiryBadge } from "@/components/companies/company-badges";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { ButtonLink } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import type { PackageState } from "@/lib/companies/dates";
import { pageCount, type ListState, type PageMeta, type StatusFilter } from "@/lib/companies/list";

/** What the list shows of a company (plain data from the server page). */
export type CompanyListRow = {
  id: string;
  companyName: string;
  ownerName: string;
  email: string;
  active: boolean;
  packageTitle: string;
  state: PackageState;
  photo: string | null;
  thumb: string | null;
};

export function CompanyList({
  rows,
  meta,
  filters,
  base,
  here,
  canEdit,
  canAdd,
}: {
  rows: CompanyListRow[];
  meta: PageMeta;
  filters: ListState;
  base: string;
  /** This list's address with its filters, for Back and Cancel on the pages it opens. */
  here: string;
  canEdit: boolean;
  canAdd: boolean;
}) {
  const { t } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.search || filters.status);
  const from = `?from=${encodeURIComponent(here)}`;

  const actions: RowAction<CompanyListRow>[] = [
    {
      label: t("common.open"),
      icon: Building2,
      accessibleLabel: (row) => t("companies.openLabel", { name: row.companyName }),
      href: (row) => `${base}/${row.id}${from}`,
    },
  ];
  if (canEdit) {
    actions.push({
      label: t("common.edit"),
      icon: Pencil,
      variant: "ghost",
      accessibleLabel: (row) => t("companies.editLabel", { name: row.companyName }),
      href: (row) => `${base}/${row.id}/edit${from}`,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("companies.filters.label")}
        active={filtered}
        onClear={() => list.go({ search: "", status: "" })}
        summary={list.pending ? t("common.loading") : t("companies.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("companies.filters.search")}
          help={t("companies.filters.searchHelp")}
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
          icon={Building2}
          action={
            filtered ? (
              <ButtonLink variant="secondary" size="lg" href={base}>
                {t("common.clearFilters")}
              </ButtonLink>
            ) : canAdd ? (
              <ButtonLink variant="primary" size="lg" href={`${base}/new${from}`}>
                {t("companies.add")}
              </ButtonLink>
            ) : null
          }
        >
          {filtered ? t("companies.empty.filtered") : t("companies.empty.none")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("companies.caption")}
          actions={actions as [RowAction<CompanyListRow>] | [RowAction<CompanyListRow>, RowAction<CompanyListRow>]}
          columns={[
            {
              key: "company",
              header: t("companies.columns.company"),
              primary: true,
              cell: (row) => (
                <span className="flex items-center gap-3">
                  <Avatar name={row.companyName} photo={row.photo} thumb={row.thumb} />
                  <span className="flex min-w-0 flex-col">
                    <span className="break-words">{row.companyName}</span>
                    <span className="text-caption font-normal text-fg-muted">
                      {t("companies.owner", { name: row.ownerName })}
                    </span>
                  </span>
                </span>
              ),
            },
            {
              key: "email",
              header: t("companies.columns.email"),
              cell: (row) => (
                <span dir="ltr" className="break-all">
                  {row.email}
                </span>
              ),
            },
            {
              key: "package",
              header: t("companies.columns.package"),
              cell: (row) => (
                <span className="flex flex-col items-start gap-1">
                  <span>{row.packageTitle || t("companies.noPackage")}</span>
                  <ExpiryBadge state={row.state} />
                </span>
              ),
            },
            {
              key: "status",
              header: t("companies.columns.status"),
              nowrap: true,
              cell: (row) => <CompanyStatus active={row.active} />,
            },
          ]}
        />
      )}

      <Pagination
        page={filters.page}
        totalPages={pageCount(meta.total, filters.limit)}
        hrefForPage={list.hrefForPage}
      />
    </div>
  );
}
