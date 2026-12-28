"use client";

import { ListChecks, ListTodo } from "lucide-react";
import { useState } from "react";

import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { Button } from "@/components/ui/button";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { DateRange, Status } from "@/components/time/parts";
import { WorkforceSelect } from "@/components/time/scheduling";
import { useI18n } from "@/i18n/client";
import { TASK_DECISIONS, type OptionFilters, type TaskPenaltyFilters } from "@/lib/pay/filters";
import { taskDecisionLabel } from "@/lib/pay/labels";
import { TASK_DECISION, type PenaltyOptionRow, type TaskPenalty } from "@/lib/pay/model";
import { formatDay, formatDayTime } from "@/lib/time/format";
import { revokeTaskPenalty } from "@/server/actions/pay-penalties";

import { Money, ReasonDialog } from "./parts";
import { PenaltyTabs } from "./penalties";

/** GET /task/incomplete-task-penalties: penalties for unfinished tasks, decided in the month run. */
export function TaskPenaltiesView({
  rows,
  total,
  totalPages,
  filters,
  zone,
  canRevoke,
  penaltiesHref,
  base,
}: {
  rows: TaskPenalty[];
  total: number;
  totalPages: number;
  filters: TaskPenaltyFilters;
  zone: string;
  canRevoke: boolean;
  penaltiesHref: string | null;
  base: string;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    search: filters.search,
    decision: filters.decision,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const [revoking, setRevoking] = useState<TaskPenalty | null>(null);
  const filtered = Boolean(filters.search || filters.decision || filters.from || filters.to);
  const clear = () => list.go({ search: "", decision: "", from: "", to: "" });
  const actions: [RowAction<TaskPenalty>] | [] = canRevoke
    ? [
        {
          label: t("pay.penalties.revoke"),
          accessibleLabel: (row) => t("pay.taskPenalties.revokeLabel", { name: row.person, task: row.task }),
          hidden: (row) => row.decision !== TASK_DECISION.applied,
          onClick: (row) => setRevoking(row),
        },
      ]
    : [];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("pay.pages.penalties")} description={t("pay.taskPenalties.intro")} />
      {penaltiesHref ? <PenaltyTabs current="tasks" penaltiesHref={penaltiesHref} tasksHref={base} /> : null}
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })} />
        <DebouncedSearch label={t("pay.taskPenalties.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("time.filters.status")}
          value={list.shown.decision}
          onChange={(event) => list.go({ decision: event.target.value as TaskPenaltyFilters["decision"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...TASK_DECISIONS.map((decision) => ({ value: decision, label: t(`pay.taskPenalties.decision.${decision}`) }))]}
        />
        <DateRange from={list.shown.from} to={list.shown.to} fromLabel={t("pay.taskPenalties.decidedFrom")} toLabel={t("pay.taskPenalties.decidedTo")} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("pay.taskPenalties.filtered") : t("pay.taskPenalties.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("pay.taskPenalties.tab")}
          actions={actions}
          columns={[
            { key: "person", header: t("time.common.person"), primary: true, cell: (row) => <bdi>{row.person}</bdi> },
            { key: "task", header: t("pay.taskPenalties.task"), cell: (row) => <bdi>{row.task || t("time.common.notSet")}</bdi> },
            { key: "taskDay", header: t("pay.taskPenalties.taskDay"), nowrap: true, cell: (row) => formatDay(row.taskStart, intlLocale, zone) },
            { key: "decision", header: t("time.filters.status"), cell: (row) => <Status label={taskDecisionLabel(row.decision)} /> },
            {
              key: "amount",
              header: t("pay.penalties.amount"),
              align: "end",
              nowrap: true,
              cell: (row) => (row.decision === TASK_DECISION.applied || row.decision === TASK_DECISION.revoked ? <Money value={row.amount ?? 0} /> : t("time.common.notSet")),
            },
            { key: "comments", header: t("pay.penalties.comments"), cell: (row) => <bdi>{row.comments || t("time.common.notSet")}</bdi> },
            { key: "decided", header: t("pay.taskPenalties.decided"), cell: (row) => (row.decidedAt ? `${row.decidedBy} · ${formatDayTime(row.decidedAt, intlLocale, zone)}` : t("time.common.notSet")) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      <ReasonDialog
        open={revoking !== null}
        kind="revoke"
        title={t("pay.taskPenalties.revokeTitle", { name: revoking?.person ?? "", task: revoking?.task ?? "" })}
        intro={t("pay.penalties.revokeIntro")}
        save={t("pay.penalties.revoke")}
        onClose={() => setRevoking(null)}
        action={(reason) => revokeTaskPenalty({ id: revoking?.id ?? "", revokeReason: reason })}
      />
    </div>
  );
}

/**
 * GET /penalty-options. Read only: the options are shared by every company on the platform, so a
 * company changing them would change them for everyone (Backend changes needed).
 */
export function PenaltyOptionsView({ rows, total, totalPages, filters }: { rows: PenaltyOptionRow[]; total: number; totalPages: number; filters: OptionFilters }) {
  const { t } = useI18n();
  const list = useListUrl({ search: filters.search, status: filters.status, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.search || filters.status);
  const clear = () => list.go({ search: "", status: "" });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("pay.pages.penaltyOptions")} description={t("pay.options.intro")} />
      <Notice kind="info">{t("pay.options.readOnly")}</Notice>
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <DebouncedSearch label={t("pay.options.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("time.filters.status")}
          value={list.shown.status}
          onChange={(event) => list.go({ status: event.target.value as OptionFilters["status"] })}
          options={[
            { value: "", label: t("time.filters.all") },
            { value: "active", label: t("time.common.on") },
            { value: "off", label: t("time.common.off") },
          ]}
        />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("pay.options.filtered") : t("pay.options.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("pay.pages.penaltyOptions")}
          columns={[
            { key: "title", header: t("pay.options.title"), primary: true, cell: (row) => <bdi>{row.title}</bdi> },
            { key: "amount", header: t("pay.options.amount"), align: "end", nowrap: true, cell: (row) => (row.amount ? <Money value={row.amount} /> : t("pay.options.anyAmount")) },
            { key: "status", header: t("time.filters.status"), cell: (row) => <Status label={row.active ? { tone: "success", key: "time.common.on" } : { tone: "neutral", key: "time.common.off" }} /> },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}
