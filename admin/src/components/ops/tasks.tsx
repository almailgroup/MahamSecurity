"use client";

import { Ban, CalendarClock, Check, ClipboardCheck, ClipboardList, Pencil, Plus, PowerOff, Trash2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { DebouncedSearch, PageSizeSelect, useListUrl } from "@/components/companies/list-controls";
import { useAreaAction } from "@/components/companies/use-area-action";
import { ExportButtons } from "@/components/comms/export-buttons";
import { DateRange, DialogButtons, SiteFilter } from "@/components/time/parts";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataList, type RowAction } from "@/components/ui/data-list";
import { EmptyState } from "@/components/ui/empty-state";
import { Checkbox, DateField, RadioGroup, Select, TextArea, TextField } from "@/components/ui/fields";
import { FilterBar } from "@/components/ui/filter-bar";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/pagination";
import { Section } from "@/components/ui/section";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { safeZone, ymdInZone } from "@/lib/companies/dates";
import {
  canApproveDay,
  canCancelSkipped,
  canDeleteDay,
  canMoveSkipped,
  canRedoDay,
  DAY_FILTERS,
  dayLabel,
  DESCRIPTION_MAX,
  MOVE_REASON_MAX,
  moveSchema,
  PRIORITIES,
  TASK_STATES,
  TASK_TYPES,
  taskSchema,
  TITLE_MAX,
  type DayFilters,
  type Me,
  type Priority,
  type Task,
  type TaskDay,
  type TaskFilters,
  type TaskType,
  type Workforce,
} from "@/lib/ops/tasks";
import { formatDay, formatDayTime, formatDays } from "@/lib/time/format";
import type { Option } from "@/lib/time/model";
import { goToSignIn, useServerForm } from "@/lib/use-server-form";
import { decideDay, deleteDay, deleteTask, exportTaskDays, exportTasks, loadTaskSchedules, saveTask, turnOffTask } from "@/server/actions/ops-tasks";

import { FileLinks, FilesField, filesValueOf, OpsStatus, useRefreshOn, type FilesValue } from "./parts";

/** Task notifications (assigned 2, updated 3, status 45, approval 46). */
const TASK_EVENTS = [2, 3, 45, 46] as const;

const PRIORITY_TONE = { low: "neutral", medium: "info", high: "pending", urgent: "danger" } as const;
const DAY_TONE = { pending: "neutral", inProgress: "progress", completed: "success", canceled: "danger", rescheduled: "info", waiting: "pending", skipped: "pending" } as const;

const typeKey = (type: TaskType) => `ops.tasks.type.${type}` as MessageKey;
const priorityKey = (priority: Priority) => `ops.tasks.priority.${priority}` as MessageKey;

/** "Sharq Pearl Residence · 22 Dec 2026 – 17 Jan 2027" from the schedule, else the server's label. */
const scheduleText = (task: Task, locale: string) =>
  task.scheduleSite && task.scheduleFrom ? `${task.scheduleSite} · ${formatDays(task.scheduleFrom, task.scheduleTo || task.scheduleFrom, locale)}` : task.schedule;
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;
const weekdayKey = (day: number) => `ops.tasks.weekday.${day}` as MessageKey;

export function TasksView({
  rows,
  total,
  totalPages,
  filters,
  base,
  sites,
  site,
  can,
}: {
  rows: Task[];
  total: number;
  totalPages: number;
  filters: TaskFilters;
  base: string;
  sites: Option[] | null;
  site?: string;
  can: { add: boolean; export: boolean; days: boolean };
}) {
  const { t, intlLocale } = useI18n();
  useRefreshOn(TASK_EVENTS, rows);
  const list = useListUrl({
    workforce: filters.workforce === "employee" ? "" : filters.workforce,
    search: filters.search,
    site: filters.site,
    state: filters.state,
    type: filters.type,
    approval: filters.approval,
    from: filters.from,
    to: filters.to,
    limit: filters.limit,
    page: filters.page,
  });
  const filtered = Boolean(filters.search || filters.site || filters.state || filters.type || filters.approval || filters.from || filters.to);
  const clear = () => list.go({ search: "", site: "", state: "", type: "", approval: "", from: "", to: "" });
  const back = encodeURIComponent(list.hrefForPage(filters.page));
  const actions: [RowAction<Task>] = [
    { label: t("ops.common.open"), accessibleLabel: (row) => t("ops.tasks.openLabel", { name: row.title }), href: (row) => `${base}/${row.id}?from=${back}` },
  ];
  const addLink = can.add ? (
    <AreaLink href={`${base}/new?from=${back}`} icon="add">
      {t("ops.pages.taskNew")}
    </AreaLink>
  ) : null;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.tasks")} description={site ? t("ops.tasks.siteIntro", { site }) : t("ops.tasks.intro")} action={addLink} />
      <SegmentedChoice
        name="workforce"
        legend={t("ops.tasks.workforceLabel")}
        value={list.shown.workforce || "employee"}
        onValueChange={(workforce) => list.go({ workforce: workforce === "employee" ? "" : workforce })}
        options={[
          { value: "employee", label: t("ops.tasks.workforce.employee") },
          { value: "supervisor", label: t("ops.tasks.workforce.supervisor") },
        ]}
      />
      {can.days ? (
        <div className="flex flex-col gap-3 rounded-control border border-outline bg-surface-raised p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-body text-fg">{filters.approval === "waiting" ? t("ops.tasks.waitingShown") : t("ops.tasks.waitingHelp")}</p>
          <Button variant={filters.approval === "waiting" ? "secondary" : "primary"} icon={ClipboardCheck} onClick={() => list.go({ approval: filters.approval === "waiting" ? "" : "waiting" })}>
            {filters.approval === "waiting" ? t("ops.tasks.showAll") : t("ops.tasks.showWaiting")}
          </Button>
        </div>
      ) : null}
      <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
        <DebouncedSearch label={t("ops.tasks.search")} value={filters.search} onSearch={(search) => list.go({ search })} />
        {site ? null : <SiteFilter sites={sites} value={list.shown.site} onChange={(value) => list.go({ site: value })} />}
        <Select
          label={t("ops.filters.status")}
          value={list.shown.state}
          onChange={(event) => list.go({ state: event.target.value as TaskFilters["state"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...TASK_STATES.map((value) => ({ value, label: t(`ops.tasks.state.${value}` as MessageKey) }))]}
        />
        <Select
          label={t("ops.tasks.typeLabel")}
          value={list.shown.type}
          onChange={(event) => list.go({ type: event.target.value as TaskFilters["type"] })}
          options={[{ value: "", label: t("ops.filters.all") }, ...(Object.keys(TASK_TYPES) as TaskType[]).map((value) => ({ value, label: t(typeKey(value)) }))]}
        />
        <DateRange from={list.shown.from} to={list.shown.to} onChange={(change) => list.go(change)} fromLabel={t("ops.tasks.from")} toLabel={t("ops.tasks.to")} />
        <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
      </FilterBar>
      {can.export ? <ExportButtons onExport={(format) => exportTasks({ format, filters })} /> : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("common.clearFilters")}
              </Button>
            ) : (
              addLink
            )
          }
        >
          {filtered ? t("ops.tasks.filtered") : t("ops.tasks.empty")}
        </EmptyState>
      ) : (
        <DataList
          rows={rows}
          rowKey={(row) => row.id}
          caption={t("ops.pages.tasks")}
          actions={actions}
          columns={[
            {
              key: "title",
              header: t("ops.tasks.title"),
              primary: true,
              cell: (row) => (
                <span className="flex flex-col">
                  <bdi className="break-words">{row.title}</bdi>
                  <span className="text-caption text-fg-muted">{t(typeKey(row.type))}</span>
                </span>
              ),
            },
            { key: "assignee", header: t("ops.tasks.assignee"), cell: (row) => <bdi>{row.assignee?.name || t("ops.common.notSet")}</bdi> },
            { key: "dates", header: t("ops.tasks.dates"), cell: (row) => formatDays(row.start, row.type === "once" ? row.start : row.end, intlLocale) },
            { key: "priority", header: t("ops.tasks.priorityLabel"), cell: (row) => <OpsStatus tone={PRIORITY_TONE[row.priority]} label={priorityKey(row.priority)} /> },
            {
              key: "status",
              header: t("ops.filters.status"),
              cell: (row) => (
                <span className="flex flex-col items-start gap-1">
                  <OpsStatus tone={row.active ? "success" : "neutral"} label={row.active ? "ops.tasks.state.active" : "ops.tasks.state.off"} />
                  {row.waitingApproval > 0 ? <span className="text-caption text-fg-muted">{t("ops.tasks.waitingCount", { count: row.waitingApproval })}</span> : null}
                </span>
              ),
            },
            { key: "days", header: t("ops.tasks.days"), nowrap: true, cell: (row) => t("ops.tasks.dayCount", { count: row.dayCount }) },
          ]}
        />
      )}
      <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* One task and its days                                                                      */
/* ------------------------------------------------------------------------------------------ */

type TaskCan = { edit: boolean; remove: boolean; turnOff: boolean; days: boolean; decide: boolean; deleteDay: boolean; export: boolean };

export function TaskDetails({
  task,
  days,
  daysFailed,
  total,
  totalPages,
  filters,
  base,
  back,
  zone,
  me,
  can,
}: {
  task: Task;
  days: TaskDay[] | null;
  daysFailed: string | null;
  total: number;
  totalPages: number;
  filters: DayFilters;
  base: string;
  back: string;
  zone: string;
  me: Me;
  can: TaskCan;
}) {
  const { t, intlLocale } = useI18n();
  const router = useRouter();
  const action = useAreaAction();
  useRefreshOn(TASK_EVENTS, task);
  const [confirm, setConfirm] = useState<"delete" | "off" | null>(null);
  const [open, setOpen] = useState<TaskDay | null>(null);
  const list = useListUrl({ from: back, status: filters.status, approval: filters.approval, dayFrom: filters.from, dayTo: filters.to, limit: filters.limit, page: filters.page });
  const filtered = Boolean(filters.status || filters.approval || filters.from || filters.to);
  const clear = () => list.go({ status: "", approval: "", dayFrom: "", dayTo: "" });
  const weekly = task.type === "weekly" ? task.daysOfWeek.map((day) => t(weekdayKey(day))).join(", ") : "";
  return (
    <div className="flex flex-col gap-8">
      {can.edit || can.remove || can.turnOff ? (
        <ButtonRow>
          {can.remove ? (
            <Button variant="danger" icon={Trash2} onClick={() => setConfirm("delete")}>
              {t("ops.tasks.delete")}
            </Button>
          ) : null}
          {can.turnOff ? (
            <Button variant="secondary" icon={PowerOff} onClick={() => setConfirm("off")}>
              {t("ops.tasks.turnOff")}
            </Button>
          ) : null}
          {can.edit ? (
            <AreaLink href={`${base}/${task.id}/edit?from=${encodeURIComponent(back)}`} icon="edit">
              {t("ops.tasks.edit")}
            </AreaLink>
          ) : null}
        </ButtonRow>
      ) : null}
      <Section title={t("ops.tasks.about")}>
        <DetailList
          empty={t("ops.common.notSet")}
          items={[
            { label: t("ops.tasks.assignee"), value: `${task.assignee?.name ?? ""} · ${t(`ops.tasks.workforce.${task.workforce}` as MessageKey)}` },
            { label: t("ops.tasks.typeLabel"), value: weekly ? `${t(typeKey(task.type))}: ${weekly}` : t(typeKey(task.type)) },
            { label: t("ops.tasks.dates"), value: formatDays(task.start, task.type === "once" ? task.start : task.end, intlLocale) },
            { label: t("ops.tasks.priorityLabel"), value: <OpsStatus tone={PRIORITY_TONE[task.priority]} label={priorityKey(task.priority)} /> },
            { label: t("ops.filters.status"), value: <OpsStatus tone={task.active ? "success" : "neutral"} label={task.active ? "ops.tasks.state.active" : "ops.tasks.state.off"} /> },
            { label: t("ops.tasks.schedule"), value: scheduleText(task, intlLocale) },
            { label: t("ops.tasks.createdBy"), value: task.createdBy ? `${task.createdBy.name} · ${formatDayTime(task.createdAt, intlLocale, zone)}` : "" },
          ]}
        />
        <div className="flex flex-col gap-2">
          <h3 className="text-label font-medium text-fg">{t("ops.tasks.description")}</h3>
          <p className="whitespace-pre-line break-words text-body text-fg">{task.description}</p>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-label font-medium text-fg">{t("ops.files.label")}</h3>
          <FileLinks files={task.files} />
        </div>
      </Section>
      {can.days ? (
        <Section title={t("ops.tasks.daysTitle")} description={t("ops.tasks.daysHelp")}>
          <FilterBar label={t("ops.filters.label")} active={filtered} onClear={clear} summary={list.pending ? t("common.loading") : t("ops.common.results", { count: total })}>
            <Select
              label={t("ops.filters.status")}
              value={list.shown.status}
              onChange={(event) => list.go({ status: event.target.value as DayFilters["status"] })}
              options={[{ value: "", label: t("ops.filters.all") }, ...DAY_FILTERS.map((value) => ({ value, label: t(`ops.tasks.dayStatus.${value}` as MessageKey) }))]}
            />
            <Select
              label={t("ops.tasks.approval")}
              value={list.shown.approval}
              onChange={(event) => list.go({ approval: event.target.value as DayFilters["approval"] })}
              options={[
                { value: "", label: t("ops.filters.all") },
                { value: "waiting", label: t("ops.tasks.dayStatus.waiting") },
                { value: "approved", label: t("ops.tasks.approvedLabel") },
              ]}
            />
            <DateRange from={list.shown.dayFrom} to={list.shown.dayTo} onChange={(change) => list.go({ ...(change.from === undefined ? {} : { dayFrom: change.from }), ...(change.to === undefined ? {} : { dayTo: change.to }) })} />
            <PageSizeSelect label={t("ops.filters.pageSize")} value={list.shown.limit} onChange={(limit) => list.go({ limit })} />
          </FilterBar>
          {can.export ? <ExportButtons onExport={(format) => exportTaskDays({ format, filters, taskId: task.id })} /> : null}
          {daysFailed ? <Notice kind="error">{daysFailed}</Notice> : null}
          {days && days.length === 0 ? <EmptyState icon={CalendarClock}>{filtered ? t("ops.tasks.daysFiltered") : t("ops.tasks.noDays")}</EmptyState> : null}
          {days && days.length > 0 ? (
            <DataList
              rows={days}
              rowKey={(row) => row.id}
              caption={t("ops.tasks.daysTitle")}
              actions={[{ label: t("ops.common.open"), accessibleLabel: (row) => t("ops.tasks.openDay", { day: formatDay(row.start, intlLocale, zone) }), onClick: (row) => setOpen(row) }]}
              columns={[
                { key: "day", header: t("ops.tasks.day"), primary: true, nowrap: true, cell: (row) => formatDay(row.start, intlLocale, zone) },
                { key: "status", header: t("ops.filters.status"), cell: (row) => <OpsStatus tone={DAY_TONE[dayLabel(row)]} label={`ops.tasks.dayStatus.${dayLabel(row)}` as MessageKey} /> },
                { key: "attempts", header: t("ops.tasks.attempts"), cell: (row) => String(Math.max(1, row.attempts.length)) },
              ]}
            />
          ) : null}
          <Pagination page={filters.page} totalPages={totalPages} hrefForPage={list.hrefForPage} />
        </Section>
      ) : null}
      {open ? <DayDialog day={open} task={task} zone={zone} me={me} can={can} onClose={() => setOpen(null)} /> : null}
      <ConfirmDialog
        open={confirm === "delete"}
        title={t("ops.tasks.deleteTitle", { name: task.title })}
        message={t("ops.tasks.deleteMessage")}
        confirmLabel={t("ops.tasks.deleteConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => action.run(() => deleteTask({ id: task.id }), () => router.push(back))}
      />
      <ConfirmDialog
        open={confirm === "off"}
        title={t("ops.tasks.turnOffTitle", { name: task.title })}
        message={t("ops.tasks.turnOffMessage")}
        confirmLabel={t("ops.tasks.turnOffConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => action.run(() => turnOffTask({ id: task.id }), () => setConfirm(null))}
      />
    </div>
  );
}

function DayDialog({ day, task, zone, me, can, onClose }: { day: TaskDay; task: Task; zone: string; me: Me; can: TaskCan; onClose: () => void }) {
  const { t, intlLocale } = useI18n();
  const action = useAreaAction();
  const [step, setStep] = useState<"view" | "move" | "delete">("view");
  const decide = can.decide;
  const approve = decide && canApproveDay(day, me);
  const move = decide && (canRedoDay(day, me) || canMoveSkipped(day, me));
  const cancel = decide && canCancelSkipped(day, me);
  const remove = can.deleteDay && canDeleteDay(day, task.active);
  const title = t("ops.tasks.dayTitle", { day: formatDay(day.start, intlLocale, zone) });
  if (step === "delete") {
    return (
      <ConfirmDialog
        open
        title={t("ops.tasks.deleteDayTitle", { day: formatDay(day.start, intlLocale, zone) })}
        message={t("ops.tasks.deleteDayMessage")}
        confirmLabel={t("ops.tasks.deleteDayConfirm")}
        cancelLabel={t("ops.common.keep")}
        busy={action.pending}
        onCancel={() => setStep("view")}
        onConfirm={() => action.run(() => deleteDay({ taskId: task.id, dayId: day.id }), onClose)}
      />
    );
  }
  return (
    <FormDialog open title={title} onClose={onClose}>
      {step === "move" ? (
        <MoveForm day={day} task={task} zone={zone} onDone={onClose} onCancel={() => setStep("view")} />
      ) : (
        <div className="flex flex-col gap-5">
          <OpsStatus tone={DAY_TONE[dayLabel(day)]} label={`ops.tasks.dayStatus.${dayLabel(day)}` as MessageKey} />
          {day.skipReason ? <Notice kind="info">{t("ops.tasks.skipped", { reason: day.skipReason })}</Notice> : null}
          {day.movedFrom ? <p className="text-body text-fg-muted">{t("ops.tasks.movedFrom", { day: formatDay(day.movedFrom, intlLocale, zone) })}</p> : null}
          {day.attempts.length === 0 ? <p className="text-body text-fg-muted">{t("ops.tasks.noUpdates")}</p> : null}
          <ol className="flex flex-col gap-3">
            {day.attempts.map((attempt) => (
              <li key={attempt.number} className="flex flex-col gap-2 rounded-control border border-outline p-4">
                <span className="text-body font-medium text-fg">{t("ops.tasks.attempt", { count: attempt.number || 1 })}</span>
                {attempt.reason ? <span className="text-body text-fg-muted">{t("ops.tasks.moveReason", { reason: attempt.reason })}</span> : null}
                {attempt.history.map((entry, index) => (
                  <div key={`${entry.at}-${index}`} className="flex flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <OpsStatus tone={DAY_TONE[entry.status]} label={`ops.tasks.dayStatus.${entry.status}` as MessageKey} />
                      <span className="text-caption text-fg-muted">{formatDayTime(entry.at, intlLocale, zone)}</span>
                    </span>
                    {entry.note ? <p className="whitespace-pre-line text-body text-fg">{entry.note}</p> : null}
                    {entry.files.length ? <FileLinks files={entry.files} /> : null}
                  </div>
                ))}
              </li>
            ))}
          </ol>
          {day.files.length ? <FileLinks files={day.files} /> : null}
          <ButtonRow>
            {remove ? (
              <Button variant="danger" icon={Trash2} onClick={() => setStep("delete")}>
                {t("ops.tasks.deleteDay")}
              </Button>
            ) : null}
            {cancel ? (
              <Button variant="secondary" icon={Ban} busy={action.pending} onClick={() => action.run(() => decideDay({ taskId: task.id, dayId: day.id, step: "cancel" }), onClose)}>
                {t("ops.tasks.cancelSkipped")}
              </Button>
            ) : null}
            {move ? (
              <Button variant={approve ? "secondary" : "primary"} icon={CalendarClock} onClick={() => setStep("move")}>
                {t("ops.tasks.redo")}
              </Button>
            ) : null}
            {approve ? (
              <Button icon={Check} busy={action.pending} onClick={() => action.run(() => decideDay({ taskId: task.id, dayId: day.id, step: "approve" }), onClose)}>
                {t("ops.tasks.approve")}
              </Button>
            ) : null}
            {!remove && !cancel && !move && !approve ? (
              <Button variant="secondary" icon={XCircle} onClick={onClose}>
                {t("ops.common.close")}
              </Button>
            ) : null}
          </ButtonRow>
        </div>
      )}
    </FormDialog>
  );
}

function MoveForm({ day, task, zone, onDone, onCancel }: { day: TaskDay; task: Task; zone: string; onDone: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  // Today in the company's zone, the day the server checks against (not the UTC day).
  const today = ymdInZone(new Date(), safeZone(zone));
  const form = useServerForm(moveSchema(today));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => decideDay({ ...values, taskId: task.id, dayId: day.id, step: "move" }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg-muted">{t("ops.tasks.redoHelp")}</p>
      <DateField name="date" label={t("ops.tasks.newDate")} min={today} max={task.end || undefined} error={form.fieldError("date")} />
      <TextArea name="reason" label={t("ops.tasks.reason")} help={t("ops.tasks.reasonHelp", { max: MOVE_REASON_MAX })} maxLength={MOVE_REASON_MAX} error={form.fieldError("reason")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onCancel} cancel={t("ops.common.cancel")} save={t("ops.tasks.redo")} busy={form.pending} />
    </form>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Add or change a task                                                                       */
/* ------------------------------------------------------------------------------------------ */

export function TaskForm({
  task,
  employees,
  supervisors,
  today,
  back,
  detailBase,
}: {
  task: Task | null;
  employees: Option[] | null;
  supervisors: Option[] | null;
  today: string;
  back: string;
  detailBase: string;
}) {
  const { t, locale, intlLocale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const editing = Boolean(task);
  const form = useServerForm(taskSchema(today, editing));
  const [workforce, setWorkforce] = useState<Workforce>(task?.workforce ?? "employee");
  const [assignee, setAssignee] = useState(task?.assignee?.id ?? "");
  const [type, setType] = useState<TaskType>(task?.type ?? "daily");
  const [schedules, setSchedules] = useState<Option[] | null | "idle">("idle");
  const [schedule, setSchedule] = useState("");
  const [days, setDays] = useState<number[]>(task?.daysOfWeek ?? []);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FilesValue>(filesValueOf(task?.files ?? []));
  const [loading, startLoading] = useTransition();
  const people = workforce === "supervisor" ? supervisors : employees;

  const pickAssignee = (value: string) => {
    setAssignee(value);
    setSchedule("");
    if (!value) {
      setSchedules("idle");
      return;
    }
    startLoading(async () => {
      const result = await loadTaskSchedules({ assignee: value });
      if (result.ok) {
        setSchedules(result.data);
        // One schedule: picked for the person.
        if (result.data.length === 1) setSchedule(result.data[0].value);
      } else if (result.error.kind === "signedOut") goToSignIn(locale);
      else {
        setSchedules(null);
        toast.error(errorText(result.error, t));
      }
    });
  };
  const initialKeys = new Set((task?.files ?? []).map((file) => file.key));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) =>
          busy
            ? Promise.resolve(undefined)
            : saveTask({ ...values, id: task?.id ?? "", files: files.files.filter((file) => !initialKeys.has(file.key)), removed: files.removed.join(",") }),
        (result) => {
          toast.success(result.message ?? t("ops.common.saved"));
          router.push(task ? back : result.data.id ? `${detailBase}/${result.data.id}` : back);
        },
      )}
      className="flex max-w-3xl flex-col gap-6"
    >
      <Section title={t("ops.tasks.who")}>
        {task ? (
          <>
            <DetailList
              empty={t("ops.common.notSet")}
              items={[
                { label: t("ops.tasks.assignee"), value: `${task.assignee?.name ?? ""} · ${t(`ops.tasks.workforce.${task.workforce}` as MessageKey)}` },
                { label: t("ops.tasks.schedule"), value: scheduleText(task, intlLocale) },
                { label: t("ops.tasks.typeLabel"), value: t(typeKey(task.type)) },
              ]}
            />
            <p className="text-body text-fg-muted">{t("ops.tasks.lockedHelp")}</p>
          </>
        ) : (
          <>
            <RadioGroup
              name="workforce"
              legend={t("ops.tasks.workforceLabel")}
              value={workforce}
              onValueChange={(value) => {
                setWorkforce(value as Workforce);
                pickAssignee("");
              }}
              error={form.fieldError("workforce")}
              options={[
                { value: "employee", label: t("ops.tasks.workforce.employee") },
                { value: "supervisor", label: t("ops.tasks.workforce.supervisor") },
              ]}
            />
            {people === null ? <Notice kind="error">{t("ops.tasks.peopleFailed")}</Notice> : null}
            {people && people.length === 0 ? <Notice kind="info">{workforce === "supervisor" ? t("ops.tasks.noSupervisors") : t("ops.tasks.noEmployees")}</Notice> : null}
            <Select
              name="assignee"
              label={workforce === "supervisor" ? t("ops.common.supervisor") : t("ops.common.employee")}
              help={workforce === "employee" ? t("ops.tasks.employeeHelp") : undefined}
              placeholder={t("ops.tasks.choosePerson")}
              options={people ?? []}
              value={assignee}
              onChange={(event) => pickAssignee(event.target.value)}
              error={form.fieldError("assignee")}
            />
            {loading ? <p className="text-body text-fg-muted">{t("common.loading")}</p> : null}
            {schedules === null ? <Notice kind="error">{t("ops.tasks.schedulesFailed")}</Notice> : null}
            {Array.isArray(schedules) && schedules.length === 0 ? <Notice kind="info">{t("ops.tasks.noSchedules")}</Notice> : null}
            {Array.isArray(schedules) && schedules.length > 0 ? (
              <Select
                name="schedule"
                label={t("ops.tasks.schedule")}
                help={type === "once" ? t("ops.tasks.scheduleOnceHelp") : undefined}
                placeholder={t("ops.tasks.chooseSchedule")}
                options={schedules}
                value={schedule}
                onChange={(event) => setSchedule(event.target.value)}
                error={form.fieldError("schedule")}
              />
            ) : (
              <input type="hidden" name="schedule" value="" />
            )}
            {form.fieldError("schedule") && !Array.isArray(schedules) ? <p className="text-body text-danger">{form.fieldError("schedule")}</p> : null}
          </>
        )}
      </Section>
      <Section title={t("ops.tasks.what")}>
        <TextField name="title" label={t("ops.tasks.title")} help={t("ops.tasks.titleHelp", { max: TITLE_MAX })} maxLength={TITLE_MAX} defaultValue={task?.title} error={form.fieldError("title")} />
        <TextArea name="description" label={t("ops.tasks.description")} help={t("ops.tasks.descriptionHelp", { max: DESCRIPTION_MAX })} maxLength={DESCRIPTION_MAX} rows={5} defaultValue={task?.description} error={form.fieldError("description")} />
        <Select
          name="priority"
          label={t("ops.tasks.priorityLabel")}
          defaultValue={task?.priority ?? "medium"}
          options={(Object.keys(PRIORITIES) as Priority[]).map((value) => ({ value, label: t(priorityKey(value)) }))}
          error={form.fieldError("priority")}
        />
        <FilesField place="task" initial={task?.files ?? []} onChange={setFiles} onBusyChange={setBusy} />
      </Section>
      <Section title={t("ops.tasks.when")}>
        {task ? null : (
          <RadioGroup
            name="type"
            legend={t("ops.tasks.typeLabel")}
            value={type}
            onValueChange={(value) => setType(value as TaskType)}
            error={form.fieldError("type")}
            options={(Object.keys(TASK_TYPES) as TaskType[]).map((value) => ({ value, label: t(typeKey(value)), help: t(`ops.tasks.typeHelp.${value}` as MessageKey) }))}
          />
        )}
        {task ? <input type="hidden" name="type" value={task.type} /> : null}
        <div className="grid gap-5 sm:grid-cols-2">
          <DateField
            name="start"
            label={type === "once" ? t("ops.tasks.onDay") : t("ops.tasks.startDate")}
            min={task ? undefined : today}
            defaultValue={task?.start ?? ""}
            readOnly={Boolean(task && (task.type === "once" || task.started))}
            help={task && (task.type === "once" || task.started) ? t("ops.tasks.startLocked") : undefined}
            error={form.fieldError("start")}
          />
          {type === "once" ? <input type="hidden" name="end" value="" /> : <DateField name="end" label={t("ops.tasks.endDate")} min={today} defaultValue={task?.end ?? ""} error={form.fieldError("end")} />}
        </div>
        {type === "weekly" ? (
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 text-label font-medium text-fg">{t("ops.tasks.weekdays")}</legend>
            <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4">
              {WEEKDAYS.map((day) => (
                <Checkbox
                  key={day}
                  label={t(weekdayKey(day))}
                  checked={days.includes(day)}
                  disabled={editing}
                  onChange={(event) => setDays((current) => (event.target.checked ? [...current, day] : current.filter((value) => value !== day)))}
                />
              ))}
            </div>
            {form.fieldError("days") ? <p className="text-body text-danger">{form.fieldError("days")}</p> : null}
          </fieldset>
        ) : null}
        <input type="hidden" name="days" value={days.join(",")} />
        {task ? <p className="text-body text-fg-muted">{t("ops.tasks.editDatesHelp", { day: formatDay(today, intlLocale) })}</p> : null}
      </Section>
      {busy ? <p className="text-body text-fg-muted">{t("ops.files.waitUpload")}</p> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <ButtonRow>
        <Button type="button" variant="secondary" onClick={() => router.push(back)}>
          {t("ops.common.cancel")}
        </Button>
        <Button type="submit" icon={task ? Pencil : Plus} busy={form.pending || busy}>
          {task ? t("ops.common.saveChanges") : t("ops.pages.taskNew")}
        </Button>
      </ButtonRow>
    </form>
  );
}
