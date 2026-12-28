/**
 * Tasks (inventory-company-ops §3): the rows the backend sends, the list's filters and query, the
 * form with the server's limits, and who may change a task or a day (the old portal's rules; the
 * server checks the creator itself). Pure, so tests can check it.
 */
import { z } from "zod";

import { cleanSearch, firstParam, isObjectId, readLimit, readPage, type SearchParams } from "@/lib/companies/list";
import { isoDay, ymdInZone } from "@/lib/companies/dates";
import { searchPattern } from "@/lib/team/list-params";
import type { MessageKey } from "@/i18n/types";
import { arr, idOf, instant, num as readNum, obj, str } from "@/lib/time/read";

import { OBJECT_ID, person, toFiles, type OpsFile, type Ref } from "./common";

export const TASK_TYPES = { daily: 1, weekly: 2, once: 3 } as const;
export type TaskType = keyof typeof TASK_TYPES;
export const PRIORITIES = { low: 1, medium: 2, high: 3, urgent: 4 } as const;
export type Priority = keyof typeof PRIORITIES;
/** A day's status (TaskStatus). */
export const DAY_STATUSES = { pending: 1, inProgress: 2, completed: 3, canceled: 4, rescheduled: 5 } as const;
export type DayStatus = keyof typeof DAY_STATUSES;
export const WORKFORCE = { employee: 5, supervisor: 8 } as const;
export type Workforce = keyof typeof WORKFORCE;

const num = (value: unknown): number => readNum(value) ?? -1;

const keyOf = <T extends Record<string, number>>(map: T, value: unknown, fallback: keyof T): keyof T =>
  (Object.keys(map) as (keyof T)[]).find((key) => map[key] === num(value)) ?? fallback;

export type Task = {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  priority: Priority;
  workforce: Workforce;
  assignee: Ref | null;
  assigneeActive: boolean;
  /** YYYY-MM-DD in the company zone. */
  start: string;
  end: string;
  daysOfWeek: number[];
  active: boolean;
  started: boolean;
  dayCount: number;
  waitingApproval: number;
  /** The server's label ("Site | DD-MM-YYYY to DD-MM-YYYY"), used when the schedule itself is missing. */
  schedule: string;
  /** The schedule the task follows: its site and days (in the company zone). */
  scheduleSite: string;
  scheduleFrom: string;
  scheduleTo: string;
  scheduleId: string;
  createdBy: Ref | null;
  createdAt: string;
  files: OpsFile[];
};

/** One row of GET /task/get-task. */
export function toTask(value: unknown, imageBase: string, zone: string): Task {
  const row = obj(value);
  const workforce = keyOf(WORKFORCE, row.userType, "employee") as Workforce;
  const assignee = obj(workforce === "supervisor" ? (row.siteSupervisor ?? row.guard) : row.guard);
  return {
    id: idOf(row),
    title: str(row.title),
    description: str(row.description),
    type: keyOf(TASK_TYPES, row.type, "daily") as TaskType,
    priority: keyOf(PRIORITIES, row.priority, "medium") as Priority,
    workforce,
    assignee: person(assignee),
    assigneeActive: assignee.isActive === undefined ? true : num(assignee.isActive) === 1,
    start: ymdInZone(instant(row.startDate) || null, zone),
    end: ymdInZone(instant(row.endDate) || null, zone),
    daysOfWeek: arr(row.daysOfWeek).map(num).filter((day) => day >= 0 && day <= 6),
    active: row.status === undefined ? true : num(row.status) === 1,
    started: row.hasStartedScheduledTasks === true,
    dayCount: Math.max(0, num(row.scheduledTaskCount)),
    waitingApproval: Math.max(0, num(row.pendingApprovalCount)),
    schedule: str(row.scheduleLabel),
    scheduleSite: str(obj(obj(row.scheduleObj).siteInfo).name),
    scheduleFrom: ymdInZone(instant(obj(row.scheduleObj).fromDate) || null, zone),
    scheduleTo: ymdInZone(instant(obj(row.scheduleObj).toDate) || null, zone),
    scheduleId: str(row.scheduleId),
    createdBy: person(row.createdBy),
    createdAt: instant(row.createdAt),
    files: toFiles(row.taskDocument ?? row.taskDocuments, imageBase),
  };
}

export type Attempt = { number: number; status: DayStatus; started: string; completed: string; reason: string; history: { status: DayStatus; note: string; at: string; files: OpsFile[] }[] };

export type TaskDay = {
  id: string;
  start: string;
  end: string;
  status: DayStatus;
  approved: boolean;
  approvedAt: string;
  skipReason: string;
  movedFrom: string;
  assignee: Ref | null;
  attempts: Attempt[];
  deadline: string;
  files: OpsFile[];
  penalty: string;
  task: { id: string; title: string; type: TaskType; workforce: Workforce; createdBy: Ref | null; assigneeId: string; start: string; end: string };
};

/** One row of GET /task/get-task-details. */
export function toTaskDay(value: unknown, imageBase: string, zone: string): TaskDay {
  const row = obj(value);
  const task = obj(row.task);
  const workforce = keyOf(WORKFORCE, task.userType ?? row.userType, "employee") as Workforce;
  return {
    id: idOf(row),
    start: instant(row.startDate),
    end: instant(row.endDate),
    status: keyOf(DAY_STATUSES, row.status, "pending") as DayStatus,
    approved: num(row.isApproved) === 1,
    approvedAt: instant(row.approvedAt),
    skipReason: str(row.skipReason),
    movedFrom: instant(row.rescheduledFromDate),
    assignee: person(row.guard),
    attempts: arr(row.attempts).map((entry) => {
      const attempt = obj(entry);
      return {
        number: Math.max(0, num(attempt.attemptNumber)),
        status: keyOf(DAY_STATUSES, attempt.status, "pending") as DayStatus,
        started: instant(attempt.startedAt),
        completed: instant(attempt.completedAt),
        reason: str(attempt.rescheduleReason),
        history: arr(attempt.statusHistory).map((item) => {
          const step = obj(item);
          return { status: keyOf(DAY_STATUSES, step.status, "pending") as DayStatus, note: str(step.note), at: instant(step.changedAt), files: toFiles(step.documents, imageBase) };
        }),
      };
    }),
    deadline: instant(row.deadlineAt),
    files: toFiles(row.scheduledTaskDocuments, imageBase),
    penalty: str(row.incompletePenaltyDecision),
    task: {
      id: idOf(task),
      title: str(task.title),
      type: keyOf(TASK_TYPES, task.type, "daily") as TaskType,
      workforce,
      createdBy: person(task.createdBy),
      assigneeId: str(task.siteSupervisorId) || str(task.guardId),
      start: ymdInZone(instant(task.startDate) || null, zone),
      end: ymdInZone(instant(task.endDate) || null, zone),
    },
  };
}

/** The status shown for a day: a completed day waiting for the creator reads "Waiting for approval". */
export const dayLabel = (day: TaskDay): DayStatus | "waiting" | "skipped" =>
  day.status === "completed" && !day.approved ? "waiting" : day.skipReason && day.status === "pending" ? "skipped" : day.status;

export type Me = { id: string; userType: number; roleId: string };

const isCreator = (createdBy: Ref | null, me: Me) => Boolean(createdBy && createdBy.id === me.id);

/** Edit (old list rule): active, assignee active, ends today or later, a one-time task not started, by the creator. */
export const canEditTask = (task: Task, me: Me, today: string) =>
  task.active && task.assigneeActive && task.end >= today && !(task.type === "once" && task.started) && isCreator(task.createdBy, me);
/** Delete: by the creator, before any day has started. */
export const canDeleteTask = (task: Task, me: Me) => isCreator(task.createdBy, me) && !task.started;
/** Switch off (permanent): by the creator while active. */
export const canTurnOff = (task: Task, me: Me) => task.active && isCreator(task.createdBy, me);

/** Approve a completed day: only the creator, while approval is pending. */
export const canApproveDay = (day: TaskDay, me: Me) => day.status === "completed" && !day.approved && isCreator(day.task.createdBy, me);
/** Move a completed day to another date: creator only. */
export const canRedoDay = canApproveDay;
const isSkipped = (day: TaskDay) => Boolean(day.skipReason) && day.status === "pending";
/** Move a skipped day: company, staff, site management (and supervisors in the app). */
export const canMoveSkipped = (day: TaskDay, me: Me) => isSkipped(day) && [3, 4, 6].includes(me.userType);
/** Cancel a skipped day: the company; site management and staff only on tasks they created. */
export const canCancelSkipped = (day: TaskDay, me: Me) => isSkipped(day) && (me.userType === 3 || ([4, 6].includes(me.userType) && isCreator(day.task.createdBy, me)));
/** Delete one day (old portal: the company or a role with task_scheduled_delete, never site management). */
export const canDeleteDay = (day: TaskDay, taskActive: boolean) => taskActive && !day.skipReason;

/* ---------------------------------------------------------------------------------------------- */
/* Filters                                                                                        */
/* ---------------------------------------------------------------------------------------------- */

export const TASK_STATES = ["active", "off"] as const;
export type TaskFilters = {
  page: number;
  limit: number;
  workforce: Workforce;
  search: string;
  site: string;
  state: "" | (typeof TASK_STATES)[number];
  type: "" | TaskType;
  approval: "" | "waiting";
  from: string;
  to: string;
};

type Params = Record<string, string | string[] | undefined>;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (value: unknown) => {
  const text = String(firstParam(value as SearchParams[string]));
  return isoDay(text);
};
const reader = (params: Params) => (name: string) => String(firstParam(params[name]) ?? "");

export function readTaskFilters(params: Params): TaskFilters {
  const pick = reader(params);
  const state = pick("state");
  const type = pick("type");
  return {
    page: readPage(pick("page")),
    limit: readLimit(pick("limit")),
    workforce: pick("workforce") === "supervisor" ? "supervisor" : "employee",
    search: cleanSearch(pick("search")),
    site: isObjectId(pick("site")) ? pick("site") : "",
    state: (TASK_STATES as readonly string[]).includes(state) ? (state as TaskFilters["state"]) : "",
    type: type in TASK_TYPES ? (type as TaskType) : "",
    approval: pick("approval") === "waiting" ? "waiting" : "",
    from: day(params.from),
    to: day(params.to),
  };
}

export function taskQuery(filters: TaskFilters, panel: "company" | "site") {
  return {
    page: filters.page,
    limit: filters.limit,
    userType: WORKFORCE[filters.workforce],
    search: filters.search ? searchPattern(filters.search) : undefined,
    siteId: panel === "company" && filters.site ? filters.site : undefined,
    status: filters.state === "active" ? 1 : filters.state === "off" ? 2 : undefined,
    type: filters.type ? TASK_TYPES[filters.type] : undefined,
    pendingApproval: filters.approval === "waiting" ? 0 : undefined,
    startDate: filters.from || undefined,
    endDate: filters.to || undefined,
  };
}

export function taskExportQuery(filters: TaskFilters, panel: "company" | "site", format: "excel" | "pdf") {
  const { page: _page, limit: _limit, siteId, ...rest } = taskQuery(filters, panel);
  void _page;
  void _limit;
  return { ...rest, siteManagementId: siteId, exportType: format === "pdf" ? 2 : 1 };
}

export const DAY_FILTERS = ["pending", "inProgress", "completed", "canceled", "rescheduled", "incomplete"] as const;
export type DayFilters = { page: number; limit: number; status: "" | (typeof DAY_FILTERS)[number]; approval: "" | "waiting" | "approved"; from: string; to: string };

export function readDayFilters(params: Params): DayFilters {
  const pick = reader(params);
  const status = pick("status");
  const approval = pick("approval");
  return {
    page: readPage(pick("page")),
    limit: readLimit(pick("limit")),
    status: (DAY_FILTERS as readonly string[]).includes(status) ? (status as DayFilters["status"]) : "",
    approval: approval === "waiting" || approval === "approved" ? approval : "",
    // `from` is the list to go back to on this page, so the dates are dayFrom / dayTo.
    from: day(params.dayFrom),
    to: day(params.dayTo),
  };
}

export function dayQuery(taskId: string, filters: DayFilters) {
  return {
    taskId,
    page: filters.page,
    limit: filters.limit,
    status: filters.status === "incomplete" ? "incomplete" : filters.status ? DAY_STATUSES[filters.status] : undefined,
    isApproved: filters.approval === "waiting" ? 0 : filters.approval === "approved" ? 1 : undefined,
    startDate: filters.from || undefined,
    endDate: filters.to || undefined,
  };
}

/* ---------------------------------------------------------------------------------------------- */
/* Forms                                                                                          */
/* ---------------------------------------------------------------------------------------------- */

export const TITLE_MIN = 5;
export const TITLE_MAX = 100;
export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 1000;
export const MOVE_REASON_MIN = 10;
export const MOVE_REASON_MAX = 250;

const text = z.string().optional().default("");
const issue = (ctx: z.RefinementCtx, path: string, message: MessageKey) => ctx.addIssue({ code: "custom", path: [path], message });

/** The task form (new and edit). On edit the server keeps type, assignee and schedule whatever is sent. */
export const taskSchema = (today: string, editing: boolean) =>
  z
    .object({
      workforce: text,
      assignee: text,
      schedule: text,
      type: text,
      title: text,
      description: text,
      start: text,
      end: text,
      days: text,
      priority: text,
    })
    .superRefine((value, ctx) => {
      if (!editing) {
        if (!(value.workforce in WORKFORCE)) issue(ctx, "workforce", "ops.tasks.errors.workforce");
        const person = OBJECT_ID.test(value.assignee);
        if (!person) issue(ctx, "assignee", "ops.tasks.errors.assignee");
        if (!(value.type in TASK_TYPES)) issue(ctx, "type", "ops.tasks.errors.type");
        // The schedule list appears once a person is chosen; until then only "Choose a person" shows.
        else if (person && value.type !== "once" && !OBJECT_ID.test(value.schedule)) issue(ctx, "schedule", "ops.tasks.errors.schedule");
      }
      const title = value.title.trim();
      if (!title) issue(ctx, "title", "ops.tasks.errors.title");
      else if (title.length < TITLE_MIN || title.length > TITLE_MAX) issue(ctx, "title", "ops.tasks.errors.titleLength");
      const description = value.description.trim();
      if (!description) issue(ctx, "description", "ops.tasks.errors.description");
      else if (description.length < DESCRIPTION_MIN || description.length > DESCRIPTION_MAX) issue(ctx, "description", "ops.tasks.errors.descriptionLength");
      if (!DAY.test(value.start)) issue(ctx, "start", "ops.tasks.errors.start");
      else if (!editing && value.start < today) issue(ctx, "start", "ops.tasks.errors.startPast");
      if (value.type !== "once") {
        if (!DAY.test(value.end)) issue(ctx, "end", "ops.tasks.errors.end");
        else if (value.end < today) issue(ctx, "end", "ops.tasks.errors.endPast");
        else if (DAY.test(value.start) && value.end < value.start) issue(ctx, "end", "ops.tasks.errors.endBeforeStart");
      }
      if (value.type === "weekly" && parseDays(value.days).length === 0) issue(ctx, "days", "ops.tasks.errors.days");
      if (value.priority && !(value.priority in PRIORITIES)) issue(ctx, "priority", "ops.tasks.errors.priority");
    });

/** "1,3,5" → [1, 3, 5] (unique 0–6). */
export function parseDays(value: string): number[] {
  const days = value
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);
  return [...new Set(days)].sort();
}

/** Move a day to another date. */
export const moveSchema = (today: string) =>
  z
    .object({ date: text, reason: text })
    .superRefine((value, ctx) => {
      if (!DAY.test(value.date)) issue(ctx, "date", "ops.tasks.errors.moveDate");
      else if (value.date < today) issue(ctx, "date", "ops.tasks.errors.movePast");
      const reason = value.reason.trim();
      if (!reason) issue(ctx, "reason", "ops.tasks.errors.reason");
      else if (reason.length < MOVE_REASON_MIN || reason.length > MOVE_REASON_MAX) issue(ctx, "reason", "ops.tasks.errors.reasonLength");
    });
