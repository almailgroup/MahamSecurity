"use client";

import { CalendarOff, Check, Pencil, Plus, Undo2, X } from "lucide-react";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { ExportButtons } from "@/components/comms/export-buttons";
import { Button, ButtonLink } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type DataColumn, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { DateRange, SiteFilter, Status } from "@/components/time/parts";
import { WorkforceSelect } from "@/components/time/scheduling";
import { useI18n } from "@/i18n/client";
import { listHref } from "@/lib/companies/list";
import type { ActionError } from "@/lib/action-result";
import { LEAVE_COMPANY_STATUSES, LEAVE_SITE_STATUSES, type LeaveFilters } from "@/lib/pay/filters";
import { leaveLabel, siteLeaveLabel } from "@/lib/pay/labels";
import { canCancelLeave, canDecideLeave, canEditLeave, DURATION, type Leave } from "@/lib/pay/model";
import { formatDayTime, formatDays } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { cancelLeave, decideLeave, decideLeaves, exportLeave } from "@/server/actions/pay-leave";

import { ReasonDialog, RowCheck } from "./parts";

export type LeaveCan = { view: boolean; decide: boolean; apply: boolean; edit: boolean; cancel: boolean };

/** Leave requests (GET /leave/leave-list; site management: /leave/get-site-leave-list, read only). */
export function LeaveListView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  base,
  site,
  can,
}: {
  rows: Leave[];
  total: number;
  totalPages: number;
  filters: LeaveFilters;
  sites: Option[] | null;
  base: string;
  site?: string;
  can: LeaveCan;
}) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const current = {
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    search: filters.search,
    companyStatus: filters.companyStatus,
    siteStatus: filters.siteStatus,
    site: filters.site,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  };
  const list = useListUrl(current);
  const filtered = Boolean(filters.search || filters.companyStatus || filters.siteStatus || filters.site || filters.from || filters.to);
  const clear = () => list.go({ search: "", companyStatus: "", siteStatus: "", site: "", from: "", to: "" });
  // From this render's filters (the list hook's copy is a render behind).
  const back = encodeURIComponent(listHref(base, current));
  const decidable = can.decide && !site ? rows.filter(canDecideLeave) : [];
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const picked = decidable.filter((row) => chosen.has(row.id));
  const [refusing, setRefusing] = useState(false);
  const [notes, setNotes] = useState<{ text: string; count: number }[]>([]);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const toggle = (id: string, on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const approveChosen = () =>
    startBusy(async () => {
      setProblem(null);
      const result = await decideLeaves({ ids: picked.map((row) => row.id), decision: "approve" });
      if (!result.ok) return setProblem(result.error);
      setNotes(result.data.notes);
      setChosen(new Set());
      toast.success(result.message ?? t("time.common.saved"));
    });
  const exportFilters = {
    workforce: list.shown.workforce,
    search: list.shown.search,
    companyStatus: list.shown.companyStatus,
    siteStatus: list.shown.siteStatus,
    site: list.shown.site,
    from: list.shown.from,
    to: list.shown.to,
  };
  const siteStatuses = site ? LEAVE_SITE_STATUSES : LEAVE_SITE_STATUSES.filter((status) => status !== "pending");
  const actions: [RowAction<Leave>] | [] = can.view
    ? [{ label: t("time.common.open"), accessibleLabel: (row) => t("pay.leave.openLabel", { name: row.person.name }), href: (row) => `${base}/${row.id}?from=${back}` }]
    : [];
  const columns: DataColumn<Leave>[] = [
    {
      key: "person",
      header: t("time.common.person"),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-40 flex-col">
          <bdi>{row.person.name}</bdi>
          <bdi className="text-label font-normal text-fg-muted">{row.typeName || t("time.common.notSet")}</bdi>
        </span>
      ),
    },
    {
      key: "dates",
      header: t("pay.leave.dates"),
      cell: (row) => (
        <span className="flex flex-col">
          <span className="whitespace-nowrap">{formatDays(row.from, row.to, intlLocale)}</span>
          <span className="text-label text-fg-muted">{t("pay.leave.dayCount", { count: row.totalDays })}</span>
        </span>
      ),
    },
    ...(site ? [] : [{ key: "site", header: t("time.common.site"), cell: (row: Leave) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) }]),
  ];
  const companyColumn: DataColumn<Leave> = { key: "companyStatus", header: t("pay.leave.companyStatus"), cell: (row) => <Status label={leaveLabel(row)} /> };
  const siteColumn: DataColumn<Leave> = { key: "siteStatus", header: t("pay.leave.siteStatus"), cell: (row) => <Status label={siteLeaveLabel(row.cancelled ? 99 : row.siteStatus)} /> };
  // Each panel leads with its own step.
  columns.push(...(site ? [siteColumn, companyColumn] : [companyColumn, siteColumn]));
  if (decidable.length > 0) {
    columns.unshift({
      key: "choose",
      header: t("pay.leave.chooseColumn"),
      cell: (row) =>
        canDecideLeave(row) ? <RowCheck checked={chosen.has(row.id)} onChange={(on) => toggle(row.id, on)} label={t("pay.leave.chooseLabel", { name: row.person.name })} /> : null,
    });
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("pay.pages.leave")}
        description={site ? t("pay.leave.siteIntro", { site }) : t("pay.leave.intro")}
        action={
          can.apply && !site ? (
            <ButtonLink href={`${base}/new?from=${back}`} icon={Plus}>
              {t("pay.leave.add")}
            </ButtonLink>
          ) : undefined
        }
      />
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <WorkforceSelect value={list.shown.workforce || "employee"} onChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })} />
        <DebouncedSearch label={t("pay.leave.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <Select
          label={t("pay.leave.companyStatus")}
          value={list.shown.companyStatus}
          onChange={(event) => list.go({ companyStatus: event.target.value as LeaveFilters["companyStatus"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...LEAVE_COMPANY_STATUSES.map((status) => ({ value: status, label: t(`pay.leave.status.${status}`) }))]}
        />
        <Select
          label={t("pay.leave.siteStatus")}
          value={list.shown.siteStatus}
          onChange={(event) => list.go({ siteStatus: event.target.value as LeaveFilters["siteStatus"] })}
          options={[{ value: "", label: t("time.filters.all") }, ...siteStatuses.map((status) => ({ value: status, label: t(`pay.leave.status.${status}`) }))]}
        />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <DateRange from={list.shown.from} to={list.shown.to} fromLabel={t("pay.leave.datesFrom")} toLabel={t("pay.leave.datesTo")} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {rows.length > 0 ? <ExportButtons onExport={(format) => exportLeave({ format, filters: exportFilters })} /> : null}
      {decidable.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-card border border-outline bg-surface p-4" role="group" aria-label={t("pay.leave.bulkLabel")}>
          <p className="text-body text-fg">{picked.length > 0 ? t("pay.leave.chosen", { count: picked.length }) : t("pay.leave.bulkHelp")}</p>
          <ButtonRow>
            <Button variant="secondary" onClick={() => setChosen(picked.length === decidable.length ? new Set() : new Set(decidable.map((row) => row.id)))}>
              {picked.length === decidable.length ? t("pay.leave.chooseNone") : t("pay.leave.chooseAll", { count: decidable.length })}
            </Button>
            {picked.length > 0 ? (
              <>
                <Button variant="danger" icon={X} onClick={() => setRefusing(true)}>
                  {t("pay.leave.refuseChosen", { count: picked.length })}
                </Button>
                <Button icon={Check} busy={busy} onClick={approveChosen}>
                  {t("pay.leave.approveChosen", { count: picked.length })}
                </Button>
              </>
            ) : null}
          </ButtonRow>
          <FormProblem problem={problem} />
        </div>
      ) : null}
      {notes.length > 0 ? (
        <Notice kind="info">
          <span className="flex flex-col gap-1">
            <span>{t("pay.leave.bulkNotes")}</span>
            {notes.map((note) => (
              <span key={note.text}>{t("pay.leave.bulkNote", { text: note.text, count: note.count })}</span>
            ))}
          </span>
        </Notice>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("pay.leave.filtered") : t("pay.leave.empty")}
        </EmptyState>
      ) : (
        <DataList rows={rows} rowKey={(row) => row.id} caption={t("pay.pages.leave")} actions={actions} columns={columns} />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      <ReasonDialog
        open={refusing}
        kind="refuse"
        title={t("pay.leave.refuseManyTitle", { count: picked.length })}
        save={t("pay.leave.refuse")}
        onClose={() => setRefusing(false)}
        action={async (reason) => {
          const result = await decideLeaves({ ids: picked.map((row) => row.id), decision: "refuse", rejectionReason: reason });
          if (result.ok) {
            setNotes(result.data.notes);
            setChosen(new Set());
          }
          return result;
        }}
      />
    </div>
  );
}

const durationKey = (row: Leave) => {
  const duration = row.days.length === 1 ? row.days[0]?.duration : DURATION.fullDay;
  if (duration === DURATION.firstHalf) return "pay.leave.duration.firstHalf" as const;
  if (duration === DURATION.secondHalf) return "pay.leave.duration.secondHalf" as const;
  return "pay.leave.duration.fullDay" as const;
};

/** One request: what was asked, the site's review, the company's decision, its changes, and the actions. */
export function LeaveDetails({ row, zone, today, can, editHref }: { row: Leave; zone: string; today: string; can: LeaveCan; editHref: string }) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const [dialog, setDialog] = useState<"refuse" | "cancel" | null>(null);
  const [busy, startBusy] = useTransition();
  const [problem, setProblem] = useState<ActionError | null>(null);
  const decide = can.decide && canDecideLeave(row);
  const edit = can.edit && canEditLeave(row);
  const cancel = can.cancel && canCancelLeave(row, today);
  const approve = () =>
    startBusy(async () => {
      setProblem(null);
      const result = await decideLeave({ id: row.id, decision: "approve" });
      if (!result.ok) return setProblem(result.error);
      toast.success(result.message ?? t("pay.leave.approved"));
    });
  const confirmCancel = () =>
    startBusy(async () => {
      const result = await cancelLeave({ id: row.id });
      setDialog(null);
      if (!result.ok) return setProblem(result.error);
      toast.success(result.message ?? t("pay.leave.cancelledDone"));
    });
  return (
    <div className="flex flex-col gap-8">
      {decide && !row.person.active ? <Notice kind="error">{t("pay.leave.personOff")}</Notice> : null}
      <Section title={t("pay.leave.request")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("time.common.person"), value: row.person.name },
            { label: t("time.common.email"), value: row.person.email, ltr: true },
            { label: t("pay.leave.type"), value: row.typeCode ? `${row.typeName} (${row.typeCode})` : row.typeName },
            { label: t("pay.leave.dates"), value: formatDays(row.from, row.to, intlLocale) },
            { label: t("pay.leave.days"), value: t("pay.leave.dayCount", { count: row.totalDays }) },
            { label: t("pay.leave.durationLabel"), value: t(durationKey(row)) },
            { label: t("time.common.site"), value: row.site?.name ?? "" },
            { label: t("time.common.reason"), value: row.reason },
            { label: t("pay.leave.appliedBy"), value: row.appliedBy },
            { label: t("pay.leave.appliedOn"), value: formatDayTime(row.createdAt, intlLocale, zone) },
            ...(row.documents.length > 0
              ? [
                  {
                    label: t("pay.leave.documents"),
                    value: (
                      <span className="flex flex-col gap-1">
                        {row.documents.map((doc) =>
                          doc.url ? (
                            <a key={doc.id} href={doc.url} target="_blank" rel="noreferrer noopener" className="text-brand underline">
                              <bdi>{doc.name}</bdi>
                            </a>
                          ) : (
                            <bdi key={doc.id}>{doc.name}</bdi>
                          ),
                        )}
                      </span>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Section>
      <Section title={t("pay.leave.siteReview")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("time.filters.status"), value: <Status label={siteLeaveLabel(row.siteStatus)} /> },
            { label: t("pay.leave.decidedBy"), value: row.siteBy },
            { label: t("pay.leave.decidedOn"), value: row.siteActionAt ? formatDayTime(row.siteActionAt, intlLocale, zone) : "" },
            { label: t("pay.leave.refusalReason"), value: row.siteReason },
          ]}
        />
      </Section>
      <Section title={t("pay.leave.companyDecision")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: t("time.filters.status"), value: <Status label={leaveLabel(row)} /> },
            { label: t("pay.leave.decidedBy"), value: row.companyBy },
            { label: t("pay.leave.decidedOn"), value: row.companyActionAt ? formatDayTime(row.companyActionAt, intlLocale, zone) : "" },
            { label: t("pay.leave.refusalReason"), value: row.companyReason },
            ...(row.cancelled
              ? [
                  { label: t("pay.leave.cancelledBy"), value: row.cancelledBy },
                  { label: t("pay.leave.cancelledOn"), value: row.cancelledAt ? formatDayTime(row.cancelledAt, intlLocale, zone) : "" },
                ]
              : []),
            ...(row.salaryReleased ? [{ label: t("pay.leave.salary"), value: t("pay.leave.salaryReleased") }] : []),
            ...(row.policyChanged ? [{ label: t("pay.leave.policy"), value: t("pay.leave.policyChanged") }] : []),
          ]}
        />
      </Section>
      {row.history.length > 0 ? (
        <Section title={t("pay.leave.changes")}>
          <ol className="flex flex-col gap-3">
            {row.history.map((change, index) => (
              <li key={`${change.at}-${index}`} className="rounded-card border border-outline bg-surface p-4 text-body text-fg">
                <p className="font-semibold">{t("pay.leave.changeBy", { name: change.by || t("time.common.notSet"), when: change.at ? formatDayTime(change.at, intlLocale, zone) : "" })}</p>
                <p>{t("pay.leave.changeFrom", { dates: formatDays(change.before.from, change.before.to, intlLocale) || t("time.common.notSet") })}</p>
                <p>{t("pay.leave.changeTo", { dates: formatDays(change.after.from, change.after.to, intlLocale) || t("time.common.notSet") })}</p>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}
      <FormProblem problem={problem} />
      {decide || edit || cancel ? (
        <ButtonRow>
          {cancel ? (
            <Button variant="secondary" icon={Undo2} onClick={() => setDialog("cancel")}>
              {t("pay.leave.cancel")}
            </Button>
          ) : null}
          {edit ? (
            <ButtonLink variant="secondary" icon={Pencil} href={editHref}>
              {t("pay.leave.edit")}
            </ButtonLink>
          ) : null}
          {decide ? (
            <Button variant="danger" icon={X} onClick={() => setDialog("refuse")}>
              {t("pay.leave.refuse")}
            </Button>
          ) : null}
          {decide ? (
            <Button icon={Check} busy={busy} onClick={approve}>
              {t("pay.leave.approve")}
            </Button>
          ) : null}
        </ButtonRow>
      ) : null}
      <ReasonDialog
        open={dialog === "refuse"}
        kind="refuse"
        title={t("pay.leave.refuseTitle", { name: row.person.name })}
        save={t("pay.leave.refuse")}
        onClose={() => setDialog(null)}
        action={(reason) => decideLeave({ id: row.id, decision: "refuse", rejectionReason: reason })}
      />
      <ConfirmDialog
        open={dialog === "cancel"}
        title={t("pay.leave.cancelTitle", { name: row.person.name })}
        message={t("pay.leave.cancelMessage", { dates: formatDays(row.from, row.to, intlLocale) })}
        confirmLabel={t("pay.leave.cancel")}
        cancelLabel={t("time.common.keep")}
        busy={busy}
        onConfirm={confirmCancel}
        onCancel={() => setDialog(null)}
      />
    </div>
  );
}
