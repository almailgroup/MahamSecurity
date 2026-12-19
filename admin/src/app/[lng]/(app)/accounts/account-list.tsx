"use client";

import { UserSearch } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/account/avatar";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { EmailText } from "@/components/team/email-text";
import { ButtonLink } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import {
  filterValues,
  filterWords,
  isFiltered,
  shownName,
  TYPE_FILTERS,
  typeWord,
  type AccountFilters,
  type AccountStatusFilter,
  type TypeFilter,
} from "@/lib/accounts/accounts";
import { pageCount, type PageMeta } from "@/lib/companies/list";

import { AccountStatus, CompanyCell, LastSignIn, linkClass, type AccountListRow, type CompanyChoice } from "./account-cells";
import { AccountDetailsDialog } from "./account-details-dialog";

export function AccountList({
  rows,
  meta,
  filters,
  base,
  companies,
}: {
  rows: AccountListRow[];
  meta: PageMeta;
  filters: AccountFilters;
  base: string;
  /** Every company for the company choice; null when the list could not be loaded. */
  companies: CompanyChoice[] | null;
}) {
  const { t } = useI18n();
  const list = useListUrl(filterValues(filters));
  const [details, setDetails] = useState<AccountListRow | null>(null);
  const filtered = isFiltered(filters);

  const companyOptions = [{ value: "", label: t("accounts.filters.allCompanies") }, ...(companies ?? [])];
  if (filters.company && !companyOptions.some((option) => option.value === filters.company)) {
    companyOptions.push({ value: filters.company, label: t("accounts.filters.linkedCompany") });
  }

  const openLabel = (row: AccountListRow) => t("accounts.list.openLabel", { name: shownName(row) });
  const actions: [RowAction<AccountListRow>, RowAction<AccountListRow>] = [
    {
      label: t("accounts.list.open"),
      variant: "secondary",
      accessibleLabel: openLabel,
      hidden: (row) => row.open.kind !== "page",
      href: (row) => (row.open.kind === "page" ? row.open.href : base),
    },
    {
      label: t("accounts.list.open"),
      variant: "secondary",
      accessibleLabel: openLabel,
      hidden: (row) => row.open.kind !== "details",
      onClick: (row) => setDetails(row),
    },
  ];

  const nameCell = (row: AccountListRow) => {
    const name = <bdi>{shownName(row)}</bdi>;
    return (
      <span className="flex items-center gap-3">
        <Avatar name={shownName(row)} photo={row.photo} thumb={row.thumb} />
        <span className="flex min-w-0 flex-wrap items-center gap-2 break-words md:min-w-40">
          {row.open.kind === "page" ? (
            <Link href={row.open.href} className={linkClass}>
              {name}
            </Link>
          ) : row.open.kind === "details" ? (
            <button type="button" className={`cursor-pointer text-start ${linkClass}`} onClick={() => setDetails(row)}>
              {name}
            </button>
          ) : (
            name
          )}
          {row.self ? <StatusBadge tone="info">{t("accounts.list.you")}</StatusBadge> : null}
        </span>
      </span>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("accounts.filters.label")}
        active={filtered}
        onClear={() => list.go({ search: "", type: "", status: "", company: "" })}
        summary={list.pending ? t("common.loading") : filtered ? t("accounts.filters.matching", { count: meta.total }) : undefined}
      >
        <DebouncedSearch label={t("accounts.filters.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("accounts.filters.type")}
          value={list.shown.type}
          onChange={(event) => list.go({ type: event.target.value as TypeFilter | "" })}
          options={[
            { value: "", label: t("accounts.filters.all") },
            ...TYPE_FILTERS.map((type) => ({ value: type, label: t(`accounts.filters.types.${filterWords[type]}`) })),
          ]}
        />
        <Select
          label={t("accounts.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as AccountStatusFilter })}
          options={[
            { value: "", label: t("accounts.filters.all") },
            { value: "active", label: t("accounts.status.active") },
            { value: "inactive", label: t("accounts.status.inactive") },
          ]}
        />
        <Select
          label={t("accounts.filters.company")}
          help={companies ? undefined : t("accounts.filters.companiesFailed")}
          value={list.shown.company}
          onChange={(event) => list.go({ company: event.target.value })}
          options={companyOptions}
        />
        <PageSizeSelect label={t("accounts.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState
          icon={UserSearch}
          action={
            filtered ? (
              <ButtonLink variant="secondary" size="lg" href={base}>
                {t("common.clearFilters")}
              </ButtonLink>
            ) : null
          }
        >
          {filtered ? t("accounts.list.empty") : t("accounts.list.none")}
        </EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t("accounts.list.caption")}
            rows={rows}
            rowKey={(row) => row.id}
            actions={actions}
            columns={[
              { key: "name", header: t("accounts.columns.name"), primary: true, cell: nameCell },
              { key: "type", header: t("accounts.columns.type"), cell: (row) => t(`accounts.types.${typeWord(row.userType)}`) },
              {
                key: "role",
                header: t("accounts.columns.role"),
                cell: (row) =>
                  row.role ? <bdi>{row.role}</bdi> : <span className="whitespace-nowrap text-fg-muted">{t("accounts.list.noRole")}</span>,
              },
              { key: "company", header: t("accounts.columns.company"), cell: (row) => <CompanyCell row={row} /> },
              {
                key: "contact",
                header: t("accounts.columns.contact"),
                cell: (row) => (
                  <span className="flex flex-col gap-1">
                    {row.email ? (
                      <span>
                        <EmailText email={row.email} />
                      </span>
                    ) : null}
                    {row.mobile ? (
                      <span>
                        <span dir="ltr" className="whitespace-nowrap tabular-nums">
                          {row.mobile}
                        </span>
                      </span>
                    ) : null}
                  </span>
                ),
              },
              {
                // One column for both, so the table stays readable next to the menu (the file and the
                // details dialog keep them apart).
                key: "status",
                header: t("accounts.columns.statusAndSignIn"),
                nowrap: true,
                cell: (row) => (
                  <span className="flex flex-col items-start gap-1">
                    <AccountStatus active={row.active} />
                    <LastSignIn value={row.lastLogin} />
                  </span>
                ),
              },
            ]}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, filters.limit)} hrefForPage={list.hrefForPage} />

      <AccountDetailsDialog row={details} onClose={() => setDetails(null)} />
    </div>
  );
}
