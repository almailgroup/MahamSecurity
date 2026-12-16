"use client";

import { Pencil, Power, ShieldCheck, Trash2 } from "lucide-react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import { pageCount, type PageMeta } from "@/lib/team/list-params";

import { useRoleActions, type RoleTarget } from "./role-dialogs";

export type RoleListRow = RoleTarget & {
  /** One sentence about what the role allows. */
  summary: string;
  /** The signed-in sub admin's own role: they cannot change it. */
  own: boolean;
};

export type RoleStatusFilter = "active" | "off" | "";

export function RoleList({
  rows,
  meta,
  filters,
  base,
  here,
  canEdit,
  canDelete,
  showPeople,
}: {
  rows: RoleListRow[];
  meta: PageMeta;
  filters: { search: string; status: RoleStatusFilter; limit: number; page: number };
  base: string;
  here: string;
  canEdit: boolean;
  canDelete: boolean;
  /** Only when the signed-in person may see the sub admins. */
  showPeople: boolean;
}) {
  const { t } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const roleActions = useRoleActions();
  const filtered = Boolean(filters.search || filters.status);
  const from = `?from=${encodeURIComponent(here)}`;

  const actions: RowAction<RoleListRow>[] = [];
  if (canEdit) {
    actions.push({
      label: t("roles.list.edit"),
      icon: Pencil,
      accessibleLabel: (row) => `${t("roles.list.edit")} ${row.name}`,
      hidden: (row) => row.own,
      href: (row) => `${base}/${row.id}/edit${from}`,
    });
  }
  if (canDelete) {
    actions.push({
      label: t("roles.list.delete"),
      icon: Trash2,
      variant: "ghost",
      accessibleLabel: (row) => `${t("roles.list.delete")} ${row.name}`,
      hidden: (row) => row.own,
      onClick: (row) => roleActions.askDelete(row),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("roles.list.filters")}
        active={filtered}
        onClear={() => list.go({ search: "", status: "" })}
        summary={t("roles.list.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("roles.list.search")}
          placeholder={t("roles.list.searchPlaceholder")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <Select
          label={t("roles.list.status")}
          value={filters.status}
          onChange={(event) => list.go({ status: event.target.value })}
          options={[
            { value: "", label: t("common.all") },
            { value: "active", label: t("roles.status.active") },
            { value: "off", label: t("roles.status.off") },
          ]}
        />
        <PageSizeSelect label={t("roles.list.pageSize")} value={filters.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState icon={ShieldCheck}>{filtered ? t("roles.list.emptyFiltered") : t("roles.list.emptyAll")}</EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t("roles.list.caption")}
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "name",
                header: t("roles.list.name"),
                primary: true,
                cell: (row) => (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <bdi>{row.name}</bdi>
                    {row.own ? <StatusBadge tone="info">{t("roles.list.yours")}</StatusBadge> : null}
                  </span>
                ),
              },
              { key: "allows", header: t("roles.list.allows"), cell: (row) => <span className="block max-w-md">{row.summary}</span> },
              ...(showPeople
                ? [
                    {
                      key: "people",
                      header: t("roles.list.people"),
                      nowrap: true,
                      cell: (row: RoleListRow) => (row.people === null ? "" : t("roles.list.peopleCount", { count: row.people })),
                    },
                  ]
                : []),
              {
                key: "status",
                header: t("roles.list.status"),
                cell: (row) => (
                  <span className="inline-flex flex-wrap items-center gap-3">
                    <StatusBadge tone={row.active ? "success" : "neutral"}>
                      {row.active ? t("roles.status.active") : t("roles.status.off")}
                    </StatusBadge>
                    {canEdit && !row.own ? (
                      <Button
                        variant="ghost"
                        size="md"
                        icon={Power}
                        busy={roleActions.busy === `toggle-${row.id}`}
                        aria-label={`${row.active ? t("roles.list.turnOff") : t("roles.list.turnOn")} ${row.name}`}
                        onClick={() => (row.active ? roleActions.askOff(row) : roleActions.turnOn(row))}
                      >
                        {row.active ? t("roles.list.turnOff") : t("roles.list.turnOn")}
                      </Button>
                    ) : null}
                  </span>
                ),
              },
            ]}
            actions={actions.slice(0, 2) as [RowAction<RoleListRow>, RowAction<RoleListRow>] | [RowAction<RoleListRow>] | []}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />
      {roleActions.dialogs}
    </div>
  );
}
