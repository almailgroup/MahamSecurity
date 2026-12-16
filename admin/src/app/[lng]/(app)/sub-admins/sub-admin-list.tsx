"use client";

import { Pencil, Power, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { EmailText } from "@/components/team/email-text";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { useTeamAction } from "@/components/team/use-team-action";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import { pageCount, type PageMeta } from "@/lib/team/list-params";
import type { SubAdminRow, SubAdminStatusFilter } from "@/lib/team/sub-admins";
import { setSubAdminActive } from "@/server/actions/sub-admins";

export function SubAdminStatus({ active }: { active: boolean }) {
  const { t } = useI18n();
  return (
    <StatusBadge tone={active ? "success" : "neutral"}>{active ? t("subAdmins.status.active") : t("subAdmins.status.off")}</StatusBadge>
  );
}

export function SubAdminList({
  rows,
  meta,
  filters,
  base,
  here,
  selfId,
  canEdit,
}: {
  rows: SubAdminRow[];
  meta: PageMeta;
  filters: { search: string; status: SubAdminStatusFilter | ""; limit: number; page: number };
  base: string;
  /** This list's address with its filters, for "Back" on the pages it opens. */
  here: string;
  selfId: string;
  canEdit: boolean;
}) {
  const { t } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const action = useTeamAction();
  const [turningOff, setTurningOff] = useState<SubAdminRow | null>(null);
  const filtered = Boolean(filters.search || filters.status);
  const from = `?from=${encodeURIComponent(here)}`;

  const toggle = (row: SubAdminRow, active: boolean) =>
    action.run(row.id, () => setSubAdminActive({ id: row.id, email: row.email, active }), () => setTurningOff(null));

  const rowAction: RowAction<SubAdminRow> = canEdit
    ? {
        label: t("subAdmins.list.edit"),
        icon: Pencil,
        accessibleLabel: (row) => `${t("subAdmins.list.edit")} ${row.name}`,
        href: (row) => `${base}/${row.id}/edit${from}`,
      }
    : {
        label: t("subAdmins.list.open"),
        accessibleLabel: (row) => `${t("subAdmins.list.open")} ${row.name}`,
        href: (row) => `${base}/${row.id}${from}`,
      };

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("subAdmins.list.filters")}
        active={filtered}
        onClear={() => list.go({ search: "", status: "" })}
        summary={t("subAdmins.list.results", { count: meta.total })}
      >
        <DebouncedSearch
          label={t("subAdmins.list.search")}
          placeholder={t("subAdmins.list.searchPlaceholder")}
          value={filters.search}
          onSearch={(search) => list.go({ search })}
        />
        <Select
          label={t("subAdmins.list.status")}
          value={filters.status}
          onChange={(event) => list.go({ status: event.target.value })}
          options={[
            { value: "", label: t("common.all") },
            { value: "active", label: t("subAdmins.status.active") },
            { value: "off", label: t("subAdmins.status.off") },
          ]}
        />
        <PageSizeSelect label={t("subAdmins.list.pageSize")} value={filters.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {rows.length === 0 ? (
        <EmptyState icon={Users}>{filtered ? t("subAdmins.list.emptyFiltered") : t("subAdmins.list.emptyAll")}</EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t("subAdmins.list.caption")}
            rows={rows}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "name",
                header: t("subAdmins.list.name"),
                primary: true,
                cell: (row) => (
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <Link
                      href={`${base}/${row.id}${from}`}
                      className="underline decoration-2 underline-offset-4 hover:no-underline"
                    >
                      <bdi>{row.name || row.email}</bdi>
                    </Link>
                    {row.id === selfId ? <StatusBadge tone="info">{t("subAdmins.list.you")}</StatusBadge> : null}
                  </span>
                ),
              },
              { key: "email", header: t("subAdmins.list.email"), cell: (row) => <EmailText email={row.email} /> },
              {
                key: "mobile",
                header: t("subAdmins.list.mobile"),
                nowrap: true,
                cell: (row) => (
                  <span dir="ltr" className="tabular-nums">
                    {row.mobile}
                  </span>
                ),
              },
              { key: "role", header: t("subAdmins.list.role"), cell: (row) => (row.roleName ? <bdi>{row.roleName}</bdi> : t("subAdmins.list.noRole")) },
              {
                key: "status",
                header: t("subAdmins.list.status"),
                cell: (row) => (
                  <span className="inline-flex flex-wrap items-center gap-3">
                    <SubAdminStatus active={row.active} />
                    {canEdit && row.id !== selfId ? (
                      <Button
                        variant="ghost"
                        size="md"
                        icon={Power}
                        busy={action.busy === row.id}
                        aria-label={`${row.active ? t("subAdmins.list.turnOff") : t("subAdmins.list.turnOn")} ${row.name}`}
                        onClick={() => (row.active ? setTurningOff(row) : toggle(row, true))}
                      >
                        {row.active ? t("subAdmins.list.turnOff") : t("subAdmins.list.turnOn")}
                      </Button>
                    ) : null}
                  </span>
                ),
              },
            ]}
            actions={[rowAction]}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />

      <ConfirmDialog
        open={turningOff !== null}
        title={t("subAdmins.details.confirmOff.title", { name: turningOff?.name ?? "" })}
        message={t("subAdmins.details.confirmOff.message", { name: turningOff?.name ?? "" })}
        confirmLabel={t("subAdmins.details.confirmOff.confirm")}
        cancelLabel={t("subAdmins.details.confirmOff.cancel")}
        busy={action.busy !== null}
        onCancel={() => setTurningOff(null)}
        onConfirm={() => turningOff && toggle(turningOff, false)}
      />
    </div>
  );
}
