"use client";

import { PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { DataList, type DataColumn } from "@/components/ui/data-list";
import { Pagination } from "@/components/ui/pagination";
import { StatusBadge } from "@/components/ui/status-badge";
import { useI18n } from "@/i18n/client";
import type { AvailabilityRow, EmployeeRow, MissingRow, SiteRow } from "@/lib/panel/dashboard";

const ltr = (value: string) => (value ? <bdi dir="ltr">{value}</bdi> : "—");

/** The sites or employees table behind "See all", with 10, 25 or 50 rows per page. */
export function OverviewList({
  view,
  rows,
  page,
  limit,
  totalPages,
}: {
  view: "sites" | "employees";
  rows: SiteRow[] | EmployeeRow[];
  page: number;
  limit: number;
  totalPages: number;
}) {
  const { t } = useI18n();
  const { go, hrefForPage } = useListUrl({ view, page, limit });
  const status = (active: boolean) => (
    <StatusBadge tone={active ? "success" : "neutral"}>
      {active ? t("panel.seeAll.activeStatus") : t("panel.seeAll.inactiveStatus")}
    </StatusBadge>
  );
  const common = {
    name: { key: "name", header: t("panel.seeAll.name"), primary: true, cell: (row: SiteRow) => <bdi>{row.name || "—"}</bdi> },
    email: { key: "email", header: t("panel.seeAll.email"), cell: (row: SiteRow) => ltr(row.email) },
    mobile: { key: "mobile", header: t("panel.seeAll.mobile"), nowrap: true, cell: (row: SiteRow) => ltr(row.mobile) },
    status: { key: "status", header: t("panel.seeAll.status"), cell: (row: SiteRow) => status(row.active) },
  } satisfies Record<string, DataColumn<SiteRow>>;
  const caption = t(view === "sites" ? "panel.seeAll.sites" : "panel.seeAll.employees");

  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <p className="text-body text-fg">{t("panel.seeAll.empty")}</p>
      ) : view === "sites" ? (
        <DataList<SiteRow>
          rows={rows as SiteRow[]}
          rowKey={(row) => row.id}
          caption={caption}
          columns={[common.name, common.email, common.mobile, common.status]}
        />
      ) : (
        <DataList<EmployeeRow>
          rows={rows as EmployeeRow[]}
          rowKey={(row) => row.id}
          caption={caption}
          columns={[
            common.name,
            { key: "site", header: t("panel.seeAll.site"), cell: (row) => (row.site ? <bdi>{row.site}</bdi> : t("panel.seeAll.notOnSite")) },
            common.email,
            common.mobile,
            common.status,
          ]}
        />
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="sm:w-48">
          <PageSizeSelect value={limit} onChange={(value) => go({ limit: value })} label={t("companies.filters.pageSize")} />
        </div>
        {totalPages > 1 ? <Pagination page={page} totalPages={totalPages} hrefForPage={hrefForPage} /> : null}
      </div>
    </div>
  );
}

/** One of the availability lists (first 10 rows). */
export function AvailabilityList({
  kind,
  rows,
  total,
  caption,
}: {
  kind: "ending" | "free";
  rows: AvailabilityRow[];
  total: number;
  caption: string;
}) {
  const { t, formatNumber } = useI18n();
  if (rows.length === 0) return <p className="text-body text-fg">{t("panel.seeAll.none")}</p>;
  const columns: DataColumn<AvailabilityRow>[] = [
    { key: "name", header: t("panel.seeAll.name"), primary: true, cell: (row) => <bdi>{row.name || "—"}</bdi> },
    { key: "site", header: t("panel.seeAll.site"), cell: (row) => (row.site ? <bdi>{row.site}</bdi> : t("panel.seeAll.notOnSite")) },
  ];
  if (kind === "ending") {
    columns.push({
      key: "days",
      header: t("panel.seeAll.daysLeft"),
      nowrap: true,
      cell: (row) => (row.daysLeft === 0 ? t("panel.seeAll.today") : t("panel.seeAll.days", { count: row.daysLeft ?? 0 })),
    });
  }
  return (
    <div className="flex flex-col gap-2">
      <DataList rows={rows} rowKey={(row) => `${row.id}-${row.until}`} caption={caption} columns={columns} />
      {total > rows.length ? (
        <p className="text-caption text-fg-muted">{t("panel.seeAll.shown", { shown: formatNumber(rows.length), total: formatNumber(total) })}</p>
      ) : null}
    </div>
  );
}

/** Site management without a site supervisor, or sites without an assigned employee (first 10 rows). */
export function MissingList({ rows, total, caption }: { rows: MissingRow[]; total: number; caption: string }) {
  const { t, formatNumber } = useI18n();
  if (rows.length === 0) return <p className="text-body text-fg">{t("panel.seeAll.none")}</p>;
  return (
    <div className="flex flex-col gap-2">
      <DataList
        rows={rows}
        rowKey={(row) => row.id}
        caption={caption}
        columns={[
          { key: "name", header: t("panel.seeAll.name"), primary: true, cell: (row) => <bdi>{row.name || "—"}</bdi> },
          { key: "email", header: t("panel.seeAll.email"), cell: (row) => ltr(row.email) },
        ]}
      />
      {total > rows.length ? (
        <p className="text-caption text-fg-muted">{t("panel.seeAll.shown", { shown: formatNumber(rows.length), total: formatNumber(total) })}</p>
      ) : null}
    </div>
  );
}
