"use server";

import { refresh } from "next/cache";

import { ok, type ActionResult } from "@/lib/action-result";
import { documentBody, idList, OBJECT_ID, readUploaded } from "@/lib/ops/common";
import {
  canApproveDay,
  canCancelSkipped,
  canDeleteTask,
  canEditTask,
  canMoveSkipped,
  canRedoDay,
  canTurnOff,
  dayQuery,
  moveSchema,
  parseDays,
  PRIORITIES,
  readDayFilters,
  readTaskFilters,
  TASK_TYPES,
  taskExportQuery,
  taskSchema,
  toTaskDay,
  WORKFORCE,
  type Task,
  type TaskDay,
} from "@/lib/ops/tasks";
import type { Option } from "@/lib/time/model";
import { arr, obj, str } from "@/lib/time/read";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { downloadFromBackend, type DownloadedFile } from "../api/download";
import { opsApi, opsSession, refused, type OpsSession } from "../ops/access";
import { findTaskFor } from "../ops/tasks";
import { fieldMessages } from "../team-access";
import { companyClock, imageBase } from "../time/load";

/*
 * Tasks (inventory-company-ops §3). The backend checks the creator on edit, delete and switch-off,
 * but has no permission check on approve, status, export and active-schedules: each action here
 * checks the role's permission names first, with the old portal's rules (lib/ops/tasks.ts).
 */

/** POST /task/task-add-update: a new task, or changes to one the person created. */
export async function saveTask(input: unknown): Promise<ActionResult<{ id: string }>> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const access = await opsSession(id ? "taskEdit" : "taskAdd");
  if (refused(access)) return access;
  const { today } = companyClock(access.session);
  const checked = taskSchema(today, Boolean(id)).safeParse({
    workforce: text(values.workforce, 20),
    assignee: text(values.assignee, 64),
    schedule: text(values.schedule, 64),
    type: text(values.type, 20),
    title: text(values.title, 300),
    description: text(values.description, 3000),
    start: text(values.start, 10),
    end: text(values.end, 10),
    days: text(values.days, 40),
    priority: text(values.priority, 20),
  });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const files = readUploaded(values.files);
  if (files === null) return failWith(t("ops.files.failed"));
  const form = checked.data;
  let existing: Task | null = null;
  if (id) {
    if (!OBJECT_ID.test(id)) return failWith(t("ops.tasks.notFound"));
    existing = (await findTaskFor(access, id)).task;
    if (!existing) return failWith(t("ops.tasks.notFound"));
    if (!canEditTask(existing, access.me, today)) return failWith(t("ops.tasks.cannotEdit"));
  }
  const type = existing?.type ?? (form.type as keyof typeof TASK_TYPES);
  const workforce = existing?.workforce ?? (form.workforce as keyof typeof WORKFORCE);
  const assignee = existing?.assignee?.id ?? form.assignee;
  const body: Record<string, unknown> = {
    title: form.title.trim(),
    description: form.description.trim(),
    type: TASK_TYPES[type],
    userType: WORKFORCE[workforce],
    priority: PRIORITIES[(form.priority || "medium") as keyof typeof PRIORITIES],
    startDate: form.start,
    ...(type === "once" ? {} : { endDate: form.end }),
    ...(type === "weekly" ? { daysOfWeek: parseDays(form.days) } : {}),
    ...(workforce === "supervisor" ? { siteSupervisorId: assignee } : { guardId: assignee }),
    ...(existing ? { taskId: id, scheduleId: existing.scheduleId || undefined } : form.schedule ? { scheduleId: form.schedule } : {}),
    taskDocument: files.map(documentBody),
    removeTaskDocument: idList(values.removed),
  };
  const result = await opsApi(access, "/task/task-add-update", { method: "POST", body });
  if (!result.ok) return result;
  refresh();
  return ok({ id: str(obj(result.data)._id) || id }, t(id ? "ops.tasks.saved" : "ops.tasks.added", { name: form.title.trim() }));
}

type Owned = { problem: ActionResult } | { access: OpsSession; task: Task; id: string; t: Awaited<ReturnType<typeof actionContext>>["t"] };

async function ownTask(input: unknown, key: "taskDelete" | "taskTurnOff"): Promise<Owned> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return { problem: failWith(t("ops.tasks.notFound")) };
  const access = await opsSession(key);
  if (refused(access)) return { problem: access };
  const { task } = await findTaskFor(access, id);
  if (!task) return { problem: failWith(t("ops.tasks.notFound")) };
  return { access, task, id, t };
}

/** DELETE /task/delete-task: the creator, before any day started. */
export async function deleteTask(input: unknown): Promise<ActionResult> {
  const found = await ownTask(input, "taskDelete");
  if ("problem" in found) return found.problem;
  const { access, task, id, t } = found;
  if (!canDeleteTask(task, access.me)) return failWith(t("ops.tasks.cannotDelete"));
  const result = await opsApi(access, "/task/delete-task", { method: "DELETE", query: { _id: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.tasks.deleted", { name: task.title }));
}

/** PUT /task/update-task-status: switch a task off for good (the creator). */
export async function turnOffTask(input: unknown): Promise<ActionResult> {
  const found = await ownTask(input, "taskTurnOff");
  if ("problem" in found) return found.problem;
  const { access, task, id, t } = found;
  if (!canTurnOff(task, access.me)) return failWith(t("ops.tasks.cannotTurnOff"));
  const result = await opsApi(access, "/task/update-task-status", { method: "PUT", body: { taskId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.tasks.turnedOff", { name: task.title }));
}

async function loadDay(access: OpsSession, taskId: string, dayId: string): Promise<TaskDay | null> {
  const { zone } = companyClock(access.session);
  // The day list has no id filter: read the task's days page by page (at most 1,000).
  for (let page = 1; page <= 10; page += 1) {
    const result = await opsApi(access, "/task/get-task-details", { query: { taskId, page, limit: 100 } });
    if (!result.ok) return null;
    const rows = arr(result.data);
    const hit = rows.find((row) => str(obj(row)._id) === dayId);
    if (hit) return toTaskDay(hit, imageBase(), zone);
    if (rows.length < 100) return null;
  }
  return null;
}

type DayStep = "approve" | "move" | "cancel";

/** PUT /task/approve-scheduled-task: approve a completed day, move a day to another date, or cancel a skipped day. */
export async function decideDay(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const taskId = text(values.taskId, 64);
  const dayId = text(values.dayId, 64);
  const step = text(values.step, 10) as DayStep;
  if (!OBJECT_ID.test(taskId) || !OBJECT_ID.test(dayId) || !["approve", "move", "cancel"].includes(step)) return failWith(t("ops.tasks.dayNotFound"));
  const access = await opsSession("taskDays", "taskDecide");
  if (refused(access)) return access;
  const day = await loadDay(access, taskId, dayId);
  if (!day) return failWith(t("ops.tasks.dayNotFound"));
  const me = access.me;
  if (step === "approve") {
    if (!canApproveDay(day, me)) return failWith(t("ops.tasks.cannotDecide"));
    const result = await opsApi(access, "/task/approve-scheduled-task", { method: "PUT", body: { scheduledTaskId: dayId, isApproved: 1 } });
    if (!result.ok) return result;
    refresh();
    return ok(null, t("ops.tasks.approved"));
  }
  if (step === "cancel") {
    if (!canCancelSkipped(day, me)) return failWith(t("ops.tasks.cannotDecide"));
    const result = await opsApi(access, "/task/approve-scheduled-task", { method: "PUT", body: { scheduledTaskId: dayId, cancelSkipped: true } });
    if (!result.ok) return result;
    refresh();
    return ok(null, t("ops.tasks.canceled"));
  }
  if (!canRedoDay(day, me) && !canMoveSkipped(day, me)) return failWith(t("ops.tasks.cannotDecide"));
  const { today } = companyClock(access.session);
  const checked = moveSchema(today).safeParse({ date: text(values.date, 10), reason: text(values.reason, 600) });
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const result = await opsApi(access, "/task/approve-scheduled-task", {
    method: "PUT",
    body: { scheduledTaskId: dayId, rescheduleReason: checked.data.reason.trim(), rescheduleDate: checked.data.date },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.tasks.moved"));
}

/** DELETE /task/delete-scheduled-task: one day of an active task (the company or a role with task_scheduled_delete). */
export async function deleteDay(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const taskId = text(values.taskId, 64);
  const dayId = text(values.dayId, 64);
  if (!OBJECT_ID.test(taskId) || !OBJECT_ID.test(dayId)) return failWith(t("ops.tasks.dayNotFound"));
  const access = await opsSession("taskDays", "taskDayDelete");
  if (refused(access)) return access;
  const day = await loadDay(access, taskId, dayId);
  if (!day || day.skipReason) return failWith(t("ops.tasks.dayNotFound"));
  const result = await opsApi(access, "/task/delete-scheduled-task", { method: "DELETE", query: { _id: dayId } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("ops.tasks.dayDeleted"));
}

/** GET /task/active-schedules?guardId=: the person's current schedules, for the form. */
export async function loadTaskSchedules(input: unknown): Promise<ActionResult<Option[]>> {
  const { t } = await actionContext();
  const assignee = text(record(input).assignee, 64);
  if (!OBJECT_ID.test(assignee)) return failWith(t("ops.tasks.errors.assignee"));
  const access = await opsSession("taskAdd");
  if (refused(access)) return access;
  const result = await opsApi(access, "/task/active-schedules", { query: { guardId: assignee } });
  if (!result.ok) return result;
  return ok(
    arr(result.data)
      .map((entry) => {
        const row = obj(entry);
        return { value: str(row.scheduleId), label: str(row.label) };
      })
      .filter((option) => OBJECT_ID.test(option.value)),
  );
}

/** Export of the task list (GET /task/export-task-summary) with the list's filters. */
export async function exportTasks(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang } = await actionContext();
  const values = record(input);
  const format = values.format === "pdf" ? "pdf" : "excel";
  const access = await opsSession("taskExport");
  if (refused(access)) return access;
  const filters = readTaskFilters(obj(values.filters) as Record<string, string>);
  return downloadFromBackend(
    "/task/export-task-summary",
    { query: taskExportQuery(filters, access.panel, format), lang, fallbackName: format === "pdf" ? "task-summary-report.pdf" : "task-summary-report.xlsx" },
    access.session,
  );
}

/** Export of one task's days (GET /task/export-scheduled-task-detail) with the day filters. */
export async function exportTaskDays(input: unknown): Promise<ActionResult<DownloadedFile>> {
  const { lang, t } = await actionContext();
  const values = record(input);
  const taskId = text(values.taskId, 64);
  if (!OBJECT_ID.test(taskId)) return failWith(t("ops.tasks.notFound"));
  const format = values.format === "pdf" ? "pdf" : "excel";
  const access = await opsSession("taskDays", "taskExport");
  if (refused(access)) return access;
  const filters = readDayFilters(obj(values.filters) as Record<string, string>);
  const { page: _page, limit: _limit, ...query } = dayQuery(taskId, filters);
  void _page;
  void _limit;
  return downloadFromBackend(
    "/task/export-scheduled-task-detail",
    { query: { ...query, exportType: format === "pdf" ? 2 : 1 }, lang, fallbackName: format === "pdf" ? "task-detail-report.pdf" : "task-detail-report.xlsx" },
    access.session,
  );
}
