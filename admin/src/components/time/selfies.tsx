"use client";

import { Camera, Check, Send, Undo2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { ExportButtons } from "@/components/comms/export-buttons";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, FieldError, RadioGroup, Select, TextArea } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { listHref } from "@/lib/companies/list";
import type { SelfieFilters } from "@/lib/time/filters";
import { formatDayTime, formatPenalty } from "@/lib/time/format";
import { approvalLabel, selfieActionKey, selfieLabel } from "@/lib/time/labels";
import { canReviewSelfie, canRevokeSelfie, SELFIE_TABS, type Option, type PenaltyOption, type SelfieRequest } from "@/lib/time/model";
import { SELFIE_NOTE_MAX, selfieReviewSchema, selfieSendSchema } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import {
  exportSelfies,
  loadSelfieGuards,
  loadSelfieHistory,
  reviewSelfie,
  revokeSelfie,
  sendSelfieRequest,
  type SelfieHistoryEntry,
} from "@/server/actions/time-requests";

import { DateRange, DialogButtons, PenaltyFields, Picture, RevokeDialog, SiteFilter, Status } from "./parts";

export type SelfieCan = { send: boolean; review: boolean; revoke: boolean };

const EVENT_KEYS: Record<number, MessageKey> = {
  1: "time.selfies.event.1",
  2: "time.selfies.event.2",
  3: "time.selfies.event.3",
  4: "time.selfies.event.4",
  5: "time.selfies.event.5",
  6: "time.selfies.event.6",
};

const TAB_KEYS = { sent: "time.selfies.tabs.sent", responded: "time.selfies.tabs.responded", missed: "time.selfies.tabs.missed", resolved: "time.selfies.tabs.resolved" } as const;

/** Selfie requests by tab (GET /selfie-reminders/missed?listType=): sent, answered, missed, resolved. */
export function SelfiesView({
  rows,
  total,
  totalPages,
  filters,
  sites,
  sendSites,
  penalties,
  base,
  zone,
  can,
}: {
  rows: SelfieRequest[];
  total: number;
  totalPages: number;
  filters: SelfieFilters;
  sites: Option[] | null;
  sendSites: Option[] | null;
  penalties: PenaltyOption[] | null;
  base: string;
  zone: string;
  can: SelfieCan;
}) {
  const { t, intlLocale } = useI18n();
  const list = useListUrl({ tab: filters.tab === "missed" ? "" : filters.tab, search: filters.search, site: filters.site, from: filters.from, to: filters.to, limit: filters.limit, page: filters.page });
  const [open, setOpen] = useState<SelfieRequest | null>(null);
  const [sending, setSending] = useState(false);
  const filtered = Boolean(filters.search || filters.site || filters.from || filters.to);
  const clear = () => list.go({ search: "", site: "", from: "", to: "" });
  const tab = filters.tab;
  const actions: [RowAction<SelfieRequest>] = [
    { label: t("time.common.open"), accessibleLabel: (row) => t("time.selfies.openLabel", { name: row.person.name }), onClick: (row) => setOpen(row) },
  ];
  const showAnswer = tab !== "sent";
  const showSteps = tab === "missed" || tab === "resolved";
  const exportFilters = Object.fromEntries(Object.entries({ ...list.shown, tab }).map(([key, value]) => [key, value === null || value === undefined ? "" : String(value)]));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("time.pages.selfies")}
        description={t("time.selfies.intro")}
        action={
          can.send ? (
            <Button icon={Send} onClick={() => setSending(true)}>
              {t("time.selfies.send")}
            </Button>
          ) : null
        }
      />
      <nav aria-label={t("time.selfies.tabsLabel")} className="flex flex-wrap gap-2">
        {SELFIE_TABS.map((entry) => (
          <AreaLink key={entry} href={listHref(base, { tab: entry === "missed" ? "" : entry })} variant={entry === tab ? "primary" : "secondary"} size="md" current={entry === tab}>
            {t(TAB_KEYS[entry])}
          </AreaLink>
        ))}
      </nav>
      <FilterBar label={t("time.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}>
        <DebouncedSearch label={t("time.selfies.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(changes) => list.go(changes)} />
        <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      <div className="flex justify-end">
        <ExportButtons onExport={(format) => exportSelfies({ format, filters: exportFilters })} />
      </div>
      {rows.length === 0 ? (
        <EmptyState
          icon={Camera}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : null
          }
        >
          {filtered ? t("time.selfies.filtered") : t(`time.selfies.empty.${tab}`)}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t(TAB_KEYS[tab])}
          actions={actions}
          columns={[
            { key: "person", header: t("time.common.employee"), primary: true, cell: (row) => <bdi>{row.person.name}</bdi> },
            { key: "site", header: t("time.common.site"), cell: (row) => (row.site?.name ? <bdi>{row.site.name}</bdi> : t("time.common.notSet")) },
            {
              key: "sent",
              header: t("time.selfies.sentAt"),
              cell: (row) => (
                <span className="flex flex-col">
                  <span>{formatDayTime(row.sentAt, intlLocale, zone)}</span>
                  <span className="text-caption text-fg-muted">{row.bySystem ? t("time.selfies.bySystem") : t("time.selfies.sentBy", { name: row.sentBy || t("time.common.notSet") })}</span>
                </span>
              ),
            },
            ...(showAnswer
              ? [
                  {
                    key: "answer",
                    header: t("time.selfies.answer"),
                    cell: (row: SelfieRequest) =>
                      row.selfie ? <Picture src={row.selfie} label={t("time.common.viewSelfie")} /> : row.reason ? <bdi className="break-words">{row.reason}</bdi> : t("time.selfies.noAnswer"),
                  },
                ]
              : []),
            ...(showSteps
              ? [
                  {
                    key: "steps",
                    header: t("time.selfies.steps"),
                    cell: (row: SelfieRequest) => (
                      <span className="flex flex-col gap-1">
                        <span className="text-caption text-fg-muted">{t("time.approvals.siteStep")}</span>
                        <Status label={approvalLabel(row.siteStatus)} />
                        <span className="text-caption text-fg-muted">{t("time.approvals.companyStep")}</span>
                        <Status label={approvalLabel(row.companyStatus)} />
                      </span>
                    ),
                  },
                ]
              : [{ key: "status", header: t("time.filters.status"), cell: (row: SelfieRequest) => <Status label={selfieLabel(row.status)} /> }]),
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
      {open ? <SelfieDetails row={open} zone={zone} can={can} penalties={penalties} onClose={() => setOpen(null)} /> : null}
      {sending ? (
        <FormDialog open title={t("time.selfies.sendTitle")} onClose={() => setSending(false)}>
          <SendForm sites={sendSites} onDone={() => setSending(false)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function SelfieDetails({ row, zone, can, penalties, onClose }: { row: SelfieRequest; zone: string; can: SelfieCan; penalties: PenaltyOption[] | null; onClose: () => void }) {
  const { t, intlLocale } = useI18n();
  const [mode, setMode] = useState<"view" | "review" | "revoke">("view");
  const [history, setHistory] = useState<SelfieHistoryEntry[] | null | "failed">(null);
  const [loading, startLoading] = useTransition();
  const review = can.review && canReviewSelfie(row);
  const revoke = can.revoke && canRevokeSelfie(row);
  const outcome = selfieActionKey(row.action);
  useEffect(() => {
    startLoading(async () => {
      const result = await loadSelfieHistory({ id: row.id });
      setHistory(result.ok ? result.data : "failed");
    });
  }, [row.id]);
  return (
    <>
      <FormDialog open={mode !== "revoke"} title={mode === "review" ? t("time.selfies.reviewTitle", { name: row.person.name }) : row.person.name} onClose={onClose}>
        {mode === "review" ? (
          <ReviewForm row={row} penalties={penalties} onDone={onClose} onCancel={() => setMode("view")} />
        ) : (
          <div className="flex flex-col gap-6">
            <DetailList
              empty={t("time.common.notSet")}
              items={[
                { label: t("time.common.site"), value: row.site?.name ?? "" },
                { label: t("time.common.shift"), value: row.shift?.name ?? "" },
                { label: t("time.selfies.sentAt"), value: formatDayTime(row.sentAt, intlLocale, zone) },
                { label: t("time.selfies.deadline"), value: formatDayTime(row.deadlineAt, intlLocale, zone) },
                { label: t("time.filters.status"), value: <Status label={selfieLabel(row.status)} /> },
                { label: t("time.approvals.siteStep"), value: <Status label={approvalLabel(row.siteStatus)} /> },
                { label: t("time.approvals.companyStep"), value: <Status label={approvalLabel(row.companyStatus)} /> },
                { label: t("time.selfies.reason"), value: row.reason },
                { label: t("time.selfies.siteNotes"), value: row.siteNotes },
                { label: t("time.selfies.notes"), value: row.notes },
                { label: t("time.attendance.outcome"), value: outcome ? t(outcome) : "" },
              ]}
            />
            <Picture src={row.selfie} label={t("time.common.viewSelfie")} />
            <section className="flex flex-col gap-3">
              <h3 className="text-h4 font-semibold text-fg">{t("time.selfies.history")}</h3>
              {loading || history === null ? (
                <p className="text-body text-fg-muted">{t("common.loading")}</p>
              ) : history === "failed" ? (
                <p className="text-body text-fg-muted">{t("time.selfies.historyFailed")}</p>
              ) : history.length === 0 ? (
                <p className="text-body text-fg-muted">{t("time.selfies.noHistory")}</p>
              ) : (
                <ol className="flex flex-col gap-2">
                  {history.map((entry) => (
                    <li key={entry.id} className="rounded-card border border-outline p-3 text-body text-fg">
                      <span className="font-semibold">{t(EVENT_KEYS[entry.event] ?? "time.selfies.event.3")}</span>
                      {entry.amount ? ` · ${formatPenalty(entry.amount, intlLocale)}` : ""}
                      <span className="block text-caption text-fg-muted">
                        {[entry.by, formatDayTime(entry.at, intlLocale, zone)].filter(Boolean).join(" · ")}
                      </span>
                      {entry.remark ? <bdi className="block">{entry.remark}</bdi> : null}
                    </li>
                  ))}
                </ol>
              )}
            </section>
            {review || revoke ? (
              <ButtonRow>
                {revoke ? (
                  <Button variant="secondary" icon={Undo2} onClick={() => setMode("revoke")}>
                    {t("time.revoke.open")}
                  </Button>
                ) : null}
                {review ? (
                  <Button icon={Check} onClick={() => setMode("review")}>
                    {t("time.selfies.review")}
                  </Button>
                ) : null}
              </ButtonRow>
            ) : null}
          </div>
        )}
      </FormDialog>
      {revoke ? (
        <RevokeDialog
          open={mode === "revoke"}
          onClose={onClose}
          title={t("time.revoke.titleFor", { name: row.person.name })}
          previous={row.previous}
          action={(values) => revokeSelfie({ ...values, id: row.id })}
        />
      ) : null}
    </>
  );
}

function ReviewForm({ row, penalties, onDone, onCancel }: { row: SelfieRequest; penalties: PenaltyOption[] | null; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(selfieReviewSchema);
  const [decision, setDecision] = useState("1");
  const [action, setAction] = useState("1");
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => reviewSelfie({ ...values, id: row.id }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <RadioGroup
        name="decision"
        legend={t("time.selfies.decision")}
        value={decision}
        onValueChange={setDecision}
        error={form.fieldError("decision")}
        options={[
          { value: "1", label: t("time.selfies.accept"), help: t("time.selfies.acceptHelp") },
          { value: "2", label: t("time.selfies.refuse"), help: t("time.selfies.refuseHelp") },
        ]}
      />
      {decision === "2" ? (
        <>
          <RadioGroup
            name="reviewAction"
            legend={t("time.attendance.outcome")}
            value={action}
            onValueChange={setAction}
            error={form.fieldError("reviewAction")}
            options={[
              { value: "1", label: t("time.outcome.absent") },
              { value: "2", label: t("time.outcome.halfDay") },
              { value: "3", label: t("time.outcome.penalty") },
            ]}
          />
          {action === "3" ? (
            <PenaltyFields options={penalties} optionName="penaltyOptionId" amountName="penaltyAmount" optionError={form.fieldError("penaltyOptionId")} amountError={form.fieldError("penaltyAmount")} />
          ) : null}
        </>
      ) : (
        <input type="hidden" name="reviewAction" value="" />
      )}
      <TextArea name="reviewNotes" label={t("time.selfies.notes")} help={t("time.selfies.notesHelp", { max: SELFIE_NOTE_MAX })} maxLength={SELFIE_NOTE_MAX} error={form.fieldError("reviewNotes")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onCancel} cancel={t("time.common.back")} save={decision === "2" ? t("time.selfies.refuse") : t("time.selfies.accept")} busy={form.pending} danger={decision === "2"} />
    </form>
  );
}

/** Send a selfie request now: to one or more employees at work, or to everyone at one or more sites. */
function SendForm({ sites, onDone }: { sites: Option[] | null; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(selfieSendSchema);
  const [target, setTarget] = useState("1");
  const [guards, setGuards] = useState<Option[] | null | "failed">(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [loading, startLoading] = useTransition();
  const needGuards = target === "1" || target === "2";
  useEffect(() => {
    if (!needGuards || guards !== null) return;
    startLoading(async () => {
      const result = await loadSelfieGuards();
      setGuards(result.ok ? result.data : "failed");
      if (!result.ok) toast.error(errorText(result.error, t));
    });
  }, [needGuards, guards, t, toast]);
  const list = guards === "failed" || guards === null ? [] : guards;
  const sitesList = sites ?? [];
  const many = target === "2" || target === "4";
  const toggle = (id: string, on: boolean) => setChosen((current) => (on ? [...current, id] : current.filter((entry) => entry !== id)));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => sendSelfieRequest(values),
        (result) => {
          toast.success(result.message ?? t("time.selfies.sent"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <RadioGroup
        name="targetType"
        legend={t("time.selfies.sendTo")}
        value={target}
        onValueChange={(value) => {
          setTarget(value);
          setChosen([]);
        }}
        error={form.fieldError("targetType")}
        options={[
          { value: "1", label: t("time.selfies.toOne") },
          { value: "2", label: t("time.selfies.toSeveral") },
          { value: "3", label: t("time.selfies.toSite") },
          { value: "4", label: t("time.selfies.toSites") },
        ]}
      />
      {needGuards && loading ? <p className="text-body text-fg-muted">{t("common.loading")}</p> : null}
      {needGuards && !loading && guards !== null && list.length === 0 ? <Notice kind="info">{t("time.selfies.noneAtWork")}</Notice> : null}
      {!needGuards && sites === null ? <Notice kind="error">{t("time.common.sitesFailed")}</Notice> : null}
      {target === "1" ? (
        <Select name="guardId" label={t("time.common.employee")} placeholder={t("time.scheduling.chooseEmployee")} help={t("time.selfies.atWorkHelp")} options={list} error={form.fieldError("guardId")} />
      ) : null}
      {target === "3" ? <Select name="siteId" label={t("time.common.site")} placeholder={t("time.common.chooseSite")} options={sitesList} error={form.fieldError("siteId")} /> : null}
      {many ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-body font-semibold text-fg">{target === "2" ? t("time.common.employees") : t("time.selfies.sites")}</legend>
          <input type="hidden" name={target === "2" ? "guardIds" : "siteIds"} value={chosen.join(",")} />
          <div className="grid max-h-72 gap-1 overflow-y-auto rounded-card border border-outline p-3">
            {(target === "2" ? list : sitesList).map((entry) => (
              <Checkbox key={entry.value} label={entry.label} checked={chosen.includes(entry.value)} onChange={(event) => toggle(entry.value, event.target.checked)} />
            ))}
          </div>
          <FieldError>{form.fieldError(target === "2" ? "guardIds" : "siteIds")}</FieldError>
        </fieldset>
      ) : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("time.selfies.sendNow")} busy={form.pending} />
    </form>
  );
}

