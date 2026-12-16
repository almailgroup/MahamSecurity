"use client";

import { ArrowRight, ShieldCheck } from "lucide-react";

import { ExportButtons } from "@/components/comms/export-buttons";
import { PageSizeSelect, useListUrl } from "@/components/team/list-controls";
import { LocalDateTime } from "@/components/team/local-date-time";
import { DataList } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { DateField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/i18n/client";
import { senderRoleKey, type Sos, type SosFilters } from "@/lib/sos/alerts";
import { pageCount, type PageMeta } from "@/lib/team/list-params";
import { exportSos } from "@/server/actions/sos";

import { SenderRole } from "./sender-role";

export function SosList({ rows, meta, filters, base }: { rows: Sos[]; meta: PageMeta; filters: SosFilters; base: string }) {
  const { t } = useI18n();
  const list = useListUrl({ start: filters.start, end: filters.end, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.start || filters.end);
  const href = (sos: Sos) => `${base}/${sos.id}`;

  return (
    <div className="flex flex-col gap-6">
      <FilterBar
        label={t("sos.filters.label")}
        active={filtered}
        onClear={() => list.go({ start: "", end: "" })}
        summary={t("sos.results", { count: meta.total })}
      >
        <DateField
          label={t("sos.filters.from")}
          value={filters.start}
          max={filters.end || undefined}
          onChange={(event) => list.go({ start: event.target.value })}
        />
        <DateField
          label={t("sos.filters.to")}
          value={filters.end}
          min={filters.start || undefined}
          onChange={(event) => list.go({ end: event.target.value })}
        />
        <PageSizeSelect label={t("sos.filters.pageSize")} value={filters.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>

      {meta.total > 0 ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-body text-fg-muted">{t("sos.order")}</p>
          <ExportButtons onExport={(format) => exportSos({ format, filters: { start: filters.start, end: filters.end } })} />
        </div>
      ) : null}

      {rows.length === 0 ? (
        <EmptyState icon={ShieldCheck}>{filtered ? t("sos.empty.filtered") : t("sos.empty.none")}</EmptyState>
      ) : (
        <div aria-busy={list.pending || undefined} className={list.pending ? "opacity-70 transition-opacity" : undefined}>
          <DataList
            caption={t("pages.sos.title")}
            rows={rows}
            rowKey={(sos) => sos.id}
            columns={[
              {
                key: "when",
                header: t("sos.columns.when"),
                primary: true,
                cell: (sos) => <LocalDateTime value={sos.createdAt} />,
              },
              {
                key: "who",
                header: t("sos.columns.who"),
                cell: (sos) => (
                  <span className="flex flex-col gap-1">
                    <bdi className="font-semibold break-words">{sos.sender.name || t("sos.unknownPerson")}</bdi>
                    <SenderRole kind={senderRoleKey(sos.sender.userType)} guardType={sos.sender.guardType} roleName={sos.sender.roleName} />
                    <span dir="auto" className="block max-w-sm break-words text-caption text-fg">
                      {sos.message || t("sos.noMessage")}
                    </span>
                  </span>
                ),
              },
              {
                key: "where",
                header: t("sos.columns.where"),
                cell: (sos) => (
                  <span className="flex flex-col gap-1">
                    {sos.site ? <bdi className="break-words">{sos.site}</bdi> : null}
                    <span dir="auto" className="block max-w-xs break-words text-caption text-fg-muted">
                      {sos.address || (sos.latitude !== null ? t("sos.mapOnly") : t("sos.noAddress"))}
                    </span>
                  </span>
                ),
              },
              {
                key: "company",
                header: t("sos.columns.company"),
                cell: (sos) => (sos.company ? <bdi className="break-words">{sos.company}</bdi> : <span className="text-fg-muted">—</span>),
              },
              {
                key: "replies",
                header: t("sos.columns.replies"),
                cell: (sos) => <span className="whitespace-nowrap">{t("sos.replyCount", { count: sos.responses.length })}</span>,
              },
            ]}
            actions={[
              {
                label: t("sos.open"),
                icon: ArrowRight,
                variant: "secondary",
                accessibleLabel: (sos) => `${t("sos.open")}: ${sos.sender.name || t("sos.unknownPerson")}`,
                href,
              },
            ]}
          />
        </div>
      )}

      <Pagination page={filters.page} totalPages={pageCount(meta.total, meta.limit)} hrefForPage={list.hrefForPage} />
    </div>
  );
}
