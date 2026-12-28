"use client";

import { Calculator, CheckCircle2, Mail, Send, Wallet } from "lucide-react";
import Link from "next/link";
import { useRef, useState, useTransition, type ReactNode } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { AreaLink } from "@/components/companies/area-link";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type DataColumn } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { RadioGroup, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { DialogButtons, Status } from "@/components/time/parts";
import { WorkforceSelect } from "@/components/time/scheduling";
import { useI18n } from "@/i18n/client";
import type { ActionError } from "@/lib/action-result";
import { formatKwd, monthNames } from "@/lib/companies/format";
import { monthEnded, type RunFilters } from "@/lib/pay/filters";
import { monthLabel, releasedLabel } from "@/lib/pay/labels";
import { releasePlan, type MonthStatus, type OpenTask, type PayrollSummary, type ReleaseFailure, type RunRow } from "@/lib/pay/model";
import { BONUS_NOTE_MAX, bonusSchema, COMMENTS_MAX, taskDecisionSchema } from "@/lib/pay/schemas";
import { formatDay } from "@/lib/time/format";
import { useServerForm } from "@/lib/use-server-form";
import { decideOpenTasks, emailPayslips, loadOpenTasks, recalculateSalaries, releaseSalaries, saveBonus } from "@/server/actions/pay-payroll";

import { MonthChooser } from "./payslip";
import { Money, RowCheck } from "./parts";

type Dialog = "tasks" | "confirm" | "recalculate" | "email" | null;

/**
 * The month run, as one guided screen (inventory §4.4 "Simplify"): choose the month, check leave,
 * bank details and bonuses, then release payslips and email them. Release asks once, with who will be
 * paid and the total, and never runs twice: one request at a time, and the server refuses rows that
 * are already released.
 */
export function PayrollRunView({
  filters,
  today,
  firstYear,
  months,
  summary,
  rows,
  total,
  totalPages,
  pendingLeave,
  leaveHref,
  pendingPenalties,
  penaltiesHref,
  payrollHref,
}: {
  filters: RunFilters;
  today: string;
  firstYear: number;
  months: MonthStatus[] | null;
  summary: PayrollSummary | null;
  rows: RunRow[];
  total: number;
  totalPages: number;
  pendingLeave: number | null;
  leaveHref: string;
  pendingPenalties: number | null;
  penaltiesHref: string;
  payrollHref: string;
}) {
  const { t, intlLocale, formatNumber } = useI18n();
  const toast = useToast();
  const list = useListUrl({
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    month: filters.month,
    year: filters.year,
    search: filters.search,
    limit: filters.limit,
    page: filters.page,
  });
  const chosenMonth = { month: filters.month, year: filters.year };
  const ended = monthEnded(chosenMonth, today);
  const monthName = `${monthNames(intlLocale, "long")[filters.month - 1] ?? ""} ${filters.year}`;
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [tasks, setTasks] = useState<OpenTask[]>([]);
  const [failures, setFailures] = useState<ReleaseFailure[]>([]);
  const [bonusRow, setBonusRow] = useState<RunRow | null>(null);
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [busy, startBusy] = useTransition();
  const lock = useRef(false);
  const releasable = ended ? rows.filter((row) => row.hasSetting && !row.released) : [];
  const plan = releasePlan(rows, chosen);
  const toEmail = rows.filter((row) => row.released && !row.emailed);
  const bankGaps = rows.filter((row) => row.bankMissing).length;
  const keep = { ...(filters.workforce === "supervisor" ? { workforce: "supervisor" } : {}) };

  const toggle = (id: string, on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  /** One request at a time: the lock stays until the answer is back. */
  const once = (work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setProblem(null);
    startBusy(async () => {
      try {
        await work();
      } finally {
        lock.current = false;
      }
    });
  };

  const startRelease = () =>
    once(async () => {
      if (plan.rows.length === 0) {
        setProblem({ kind: "message", message: t("pay.run.noneChosen") });
        return;
      }
      const open = await loadOpenTasks({ ...chosenMonth, ids: plan.rows.map((row) => row.id) });
      if (!open.ok) return setProblem(open.error);
      setTasks(open.data);
      setDialog(open.data.length > 0 ? "tasks" : "confirm");
    });

  const release = () =>
    once(async () => {
      const result = await releaseSalaries({ ...chosenMonth, workforce: filters.workforce, ids: plan.rows.map((row) => row.id) });
      if (!result.ok) {
        setDialog(null);
        return setProblem(result.error);
      }
      if (result.data.status === "recalculate") {
        setDialog("recalculate");
        return;
      }
      setDialog(null);
      setFailures(result.data.failures);
      setChosen(new Set());
      toast.success(result.message ?? t("time.common.saved"));
    });

  const recalculate = (thenRelease: boolean) =>
    once(async () => {
      const result = await recalculateSalaries({ ...chosenMonth, workforce: filters.workforce });
      if (!result.ok) {
        setDialog(null);
        return setProblem(result.error);
      }
      toast.success(result.message ?? t("pay.run.recalculated"));
      if (!thenRelease) return;
      const again = await releaseSalaries({ ...chosenMonth, workforce: filters.workforce, ids: plan.rows.map((row) => row.id) });
      setDialog(null);
      if (!again.ok) return setProblem(again.error);
      if (again.data.status === "recalculate") return setProblem({ kind: "message", message: t("pay.run.stillStale") });
      setFailures(again.data.failures);
      setChosen(new Set());
      toast.success(again.message ?? t("time.common.saved"));
    });

  const email = () =>
    once(async () => {
      const result = await emailPayslips({ ...chosenMonth, ids: toEmail.map((row) => row.id) });
      setDialog(null);
      if (!result.ok) return setProblem(result.error);
      toast.success(result.message ?? t("time.common.saved"));
    });

  const columns: DataColumn<RunRow>[] = [
    {
      key: "person",
      header: t("time.common.person"),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-36 flex-col">
          <bdi>{row.name}</bdi>
          {row.number ? (
            <bdi dir="ltr" className="self-start text-label font-normal text-fg-muted">
              {row.number}
            </bdi>
          ) : null}
        </span>
      ),
    },
    { key: "net", header: t("pay.run.net"), align: "end", nowrap: true, cell: (row) => <Money value={row.net} /> },
    { key: "bonus", header: t("pay.run.bonus"), align: "end", nowrap: true, cell: (row) => <Money value={row.bonus} /> },
    { key: "penalty", header: t("pay.run.penalty"), align: "end", nowrap: true, cell: (row) => <Money value={row.penalty} /> },
    {
      key: "released",
      header: t("pay.run.payslip"),
      cell: (row) => (
        <span className="flex flex-col items-start gap-1">
          <Status label={row.hasSetting ? releasedLabel(row.released) : { tone: "danger", key: "pay.run.noSetting" }} />
          {row.emailed ? <span className="text-label text-fg-muted">{t("pay.run.emailedColumn")}</span> : null}
        </span>
      ),
    },
    { key: "bank", header: t("pay.payroll.bank"), cell: (row) => <Status label={row.bankMissing ? { tone: "pending", key: "pay.payroll.bankMissing" } : { tone: "success", key: "pay.payroll.bankSaved" }} /> },
  ];
  if (releasable.length > 0) {
    columns.unshift({
      key: "choose",
      header: t("pay.leave.chooseColumn"),
      cell: (row) => (row.hasSetting && !row.released ? <RowCheck checked={chosen.has(row.id)} onChange={(on) => toggle(row.id, on)} label={t("pay.run.chooseLabel", { name: row.name })} /> : null),
    });
  }
  const yearMonths = (months ?? []).filter((row) => row.year === filters.year);
  const [thisYear, thisMonth] = today.split("-").map(Number) as [number, number];
  const stateOf = (row: MonthStatus) =>
    row.year < thisYear || (row.year === thisYear && row.month < thisMonth) ? "past" : row.year === thisYear && row.month === thisMonth ? "current" : "upcoming";
  const monthHref = (row: MonthStatus) => `?${new URLSearchParams({ ...keep, month: String(row.month), year: String(row.year) }).toString()}`;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t("pay.pages.payrollRun")}
        description={t("pay.run.intro")}
        action={
          <AreaLink href={payrollHref} icon="back" variant="secondary" size="md">
            {t("pay.run.back")}
          </AreaLink>
        }
      />
      <Section title={t("pay.run.monthSection")}>
        <div className="flex flex-col gap-5">
          <div className="grid gap-5 sm:grid-cols-3">
            <WorkforceSelect value={filters.workforce} onChange={(next) => list.go({ workforce: next === "employee" ? "" : next })} />
            <div className="sm:col-span-2">
              <MonthChooser chosen={chosenMonth} today={today} firstYear={firstYear} keep={keep} />
            </div>
          </div>
          {months === null ? <Notice kind="error">{t("pay.run.monthsFailed")}</Notice> : null}
          {yearMonths.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6" aria-label={t("pay.run.monthsLabel", { year: filters.year })}>
              {yearMonths.map((row) => {
                const current = row.month === filters.month;
                return (
                  <li key={row.month}>
                    <Link
                      href={monthHref(row)}
                      aria-current={current ? "page" : undefined}
                      className={`flex min-h-control-md flex-col gap-1 rounded-card border p-3 text-body ${current ? "border-brand bg-surface-muted" : "border-outline bg-surface"}`}
                    >
                      <span className="font-semibold text-fg">{monthNames(intlLocale, "long")[row.month - 1]}</span>
                      <Status label={monthLabel(row, stateOf(row))} />
                      <span className="text-label text-fg-muted">{t("pay.run.paidOf", { paid: row.paid, total: row.total })}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {summary ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              {[
                { label: t("pay.run.people"), value: formatNumber(summary.people) },
                { label: t("pay.run.paidPeople"), value: formatNumber(summary.paid) },
                { label: t("pay.run.bankTransfer"), value: formatKwd(summary.bankTransfer, intlLocale) },
              ].map((tile) => (
                <div key={tile.label} className="rounded-card border border-outline bg-surface p-4">
                  <dt className="text-label text-fg-muted">{tile.label}</dt>
                  <dd className="text-heading font-semibold text-fg">
                    <bdi>{tile.value}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          {!ended ? <Notice kind="info">{t("pay.run.notEndedNote", { month: monthName })}</Notice> : null}
        </div>
      </Section>

      <Section title={t("pay.run.step1")}>
        <Step done={pendingLeave === 0} text={pendingLeave === null ? t("pay.run.leaveUnknown") : pendingLeave === 0 ? t("pay.run.leaveDone") : t("pay.run.leaveWaiting", { count: pendingLeave })}>
          {pendingLeave ? (
            <AreaLink href={leaveHref} icon="forward" variant="secondary" size="md">
              {t("pay.run.openLeave")}
            </AreaLink>
          ) : null}
        </Step>
      </Section>
      <Section title={t("pay.run.step2")}>
        <Step done={bankGaps === 0} text={bankGaps === 0 ? t("pay.run.bankDone") : t("pay.run.bankMissing", { count: bankGaps })}>
          {bankGaps > 0 ? (
            <AreaLink href={payrollHref} icon="forward" variant="secondary" size="md">
              {t("pay.run.openPayroll")}
            </AreaLink>
          ) : null}
        </Step>
      </Section>
      <Section title={t("pay.run.step3")}>
        <Step
          done={pendingPenalties === 0}
          text={pendingPenalties === null ? t("pay.run.bonusHelp") : pendingPenalties === 0 ? t("pay.run.penaltiesDone") : t("pay.run.penaltiesWaiting", { count: pendingPenalties })}
        >
          {pendingPenalties ? (
            <AreaLink href={penaltiesHref} icon="forward" variant="secondary" size="md">
              {t("pay.run.openPenalties")}
            </AreaLink>
          ) : null}
        </Step>
      </Section>

      <Section title={t("pay.run.step4")} description={t("pay.run.step4Help")}>
        <div className="flex flex-col gap-5">
          <FilterBar
            label={t("time.filters.label")}
            active={Boolean(filters.search)}
            onClear={() => list.go({ search: "" })}
            summary={list.pending ? t("common.loading") : t("time.common.results", { count: total })}
          >
            <DebouncedSearch label={t("pay.payroll.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
            <PageSizeSelect label={t("time.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
          </FilterBar>
          <ButtonRow>
            <Button variant="secondary" icon={Calculator} busy={busy && dialog === null} onClick={() => recalculate(false)}>
              {t("pay.run.recalculate")}
            </Button>
            {releasable.length > 0 ? (
              <Button variant="secondary" onClick={() => setChosen(plan.rows.length === releasable.length ? new Set() : new Set(releasable.map((row) => row.id)))}>
                {plan.rows.length === releasable.length ? t("pay.leave.chooseNone") : t("pay.run.chooseAll", { count: releasable.length })}
              </Button>
            ) : null}
            {ended ? (
              <Button icon={Send} busy={busy && dialog !== "email"} onClick={startRelease}>
                {t("pay.run.release", { count: plan.rows.length })}
              </Button>
            ) : null}
            {toEmail.length > 0 ? (
              <Button variant="secondary" icon={Mail} onClick={() => setDialog("email")}>
                {t("pay.run.email", { count: toEmail.length })}
              </Button>
            ) : null}
          </ButtonRow>
          <FormProblem problem={problem} />
          {failures.length > 0 ? (
            <Notice kind="error">
              <span className="flex flex-col gap-1">
                <span>{t("pay.run.failuresTitle", { count: failures.length })}</span>
                {failures.map((failure) => (
                  <span key={failure.id || failure.name}>
                    <bdi>{failure.name || failure.id}</bdi>: {failure.error}
                  </span>
                ))}
              </span>
            </Notice>
          ) : null}
          {rows.length === 0 ? (
            <EmptyState icon={Wallet}>{filters.search ? t("pay.run.filtered") : t("pay.run.empty", { month: monthName })}</EmptyState>
          ) : (
            <DataList
              rows={rows}
              rowKey={(row) => row.id}
              caption={t("pay.run.listCaption", { month: monthName })}
              columns={columns}
              actions={ended ? [{ label: t("pay.run.bonusButton"), accessibleLabel: (row) => t("pay.run.bonusLabel", { name: row.name }), hidden: (row) => row.released, onClick: (row) => setBonusRow(row) }] : []}
            />
          )}
          <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
        </div>
      </Section>

      {dialog === "tasks" ? (
        <FormDialog open title={t("pay.run.tasksTitle", { count: tasks.length })} onClose={() => setDialog(null)}>
          <TaskDecisionForm tasks={tasks} month={chosenMonth} onCancel={() => setDialog(null)} onDone={() => setDialog("confirm")} />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        open={dialog === "confirm"}
        title={t("pay.run.confirmTitle", { count: plan.rows.length, month: monthName })}
        message={
          <span className="flex flex-col gap-2">
            <span>{t("pay.run.confirmMessage", { count: plan.rows.length, total: formatKwd(plan.total, intlLocale) })}</span>
            <span className="text-label text-fg-muted">{plan.rows.slice(0, 8).map((row) => row.name).join(intlLocale.startsWith("ar") ? "، " : ", ")}{plan.rows.length > 8 ? t("pay.run.andMore", { count: plan.rows.length - 8 }) : ""}</span>
          </span>
        }
        confirmLabel={t("pay.run.releaseNow")}
        cancelLabel={t("pay.run.notYet")}
        busy={busy}
        onConfirm={release}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "recalculate"}
        title={t("pay.run.recalculateTitle")}
        message={t("pay.run.recalculateMessage")}
        confirmLabel={t("pay.run.recalculateAndRelease")}
        cancelLabel={t("pay.run.notYet")}
        busy={busy}
        onConfirm={() => recalculate(true)}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === "email"}
        title={t("pay.run.emailTitle", { count: toEmail.length })}
        message={t("pay.run.emailMessage", { month: monthName })}
        confirmLabel={t("pay.run.emailNow")}
        cancelLabel={t("pay.run.notYet")}
        busy={busy}
        onConfirm={email}
        onCancel={() => setDialog(null)}
      />
      {bonusRow ? (
        <FormDialog open title={t("pay.run.bonusTitle", { name: bonusRow.name })} onClose={() => setBonusRow(null)}>
          <BonusForm row={bonusRow} month={chosenMonth} onDone={() => setBonusRow(null)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function Step({ done, text, children }: { done: boolean; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      {done ? <CheckCircle2 aria-hidden="true" className="size-icon-lg flex-none text-success" /> : null}
      <p className="text-body text-fg">{text}</p>
      {children}
    </div>
  );
}

function BonusForm({ row, month, onDone }: { row: RunRow; month: { month: number; year: number }; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(bonusSchema);
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => saveBonus({ ...values, ...month, id: row.id, penalty: String(row.penalty) }),
        (result) => {
          toast.success(result.message ?? t("pay.run.bonusSaved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <TextField name="bonus" label={t("pay.run.bonusKwd")} inputMode="decimal" dir="ltr" defaultValue={String(row.bonus)} error={form.fieldError("bonus")} />
      <TextArea name="bonusNote" label={t("pay.run.bonusNote")} help={t("pay.run.bonusNoteHelp", { max: BONUS_NOTE_MAX })} maxLength={BONUS_NOTE_MAX} defaultValue={row.bonusNote} error={form.fieldError("bonusNote")} />
      <Notice kind="info">{t("pay.run.penaltyNote")}</Notice>
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("time.common.saveChanges")} busy={form.pending} />
    </form>
  );
}

/** Unfinished tasks of the people being paid: apply a penalty (amount and comments) or skip, per task. */
function TaskDecisionForm({ tasks, month, onCancel, onDone }: { tasks: OpenTask[]; month: { month: number; year: number }; onCancel: () => void; onDone: () => void }) {
  const { t, intlLocale } = useI18n();
  const toast = useToast();
  const ids = tasks.map((task) => task.id);
  const form = useServerForm(taskDecisionSchema(ids));
  const [choices, setChoices] = useState<Record<string, string>>({});
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => decideOpenTasks({ ...month, tasks: ids, values }),
        (result) => {
          toast.success(result.message ?? t("pay.run.tasksDecided"));
          onDone();
        },
      )}
      className="flex flex-col gap-6"
    >
      <p className="text-body text-fg">{t("pay.run.tasksIntro")}</p>
      {tasks.map((task) => (
        <fieldset key={task.id} className="flex flex-col gap-4 rounded-card border border-outline p-4">
          <legend className="px-1 text-body font-semibold text-fg">
            <bdi>{task.person}</bdi> · <bdi>{task.title}</bdi>
          </legend>
          <p className="text-label text-fg-muted">{t("pay.run.taskDates", { start: formatDay(task.start, intlLocale), end: formatDay(task.deadline, intlLocale) })}</p>
          <RadioGroup
            name={`d_${task.id}`}
            legend={t("pay.run.taskDecision")}
            value={choices[task.id] ?? ""}
            onValueChange={(value) => setChoices((current) => ({ ...current, [task.id]: value }))}
            error={form.fieldError(`d_${task.id}`)}
            options={[
              { value: "apply", label: t("pay.run.applyPenalty") },
              { value: "skip", label: t("pay.run.skipPenalty") },
            ]}
          />
          {choices[task.id] === "apply" ? (
            <>
              <TextField name={`a_${task.id}`} label={t("pay.penalties.amountKwd")} inputMode="decimal" dir="ltr" error={form.fieldError(`a_${task.id}`)} />
              <TextArea name={`c_${task.id}`} label={t("pay.penalties.comments")} help={t("pay.run.taskCommentsHelp", { max: COMMENTS_MAX })} maxLength={COMMENTS_MAX} error={form.fieldError(`c_${task.id}`)} />
            </>
          ) : null}
        </fieldset>
      ))}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onCancel} cancel={t("time.common.cancel")} save={t("pay.run.tasksSave")} busy={form.pending} />
    </form>
  );
}
