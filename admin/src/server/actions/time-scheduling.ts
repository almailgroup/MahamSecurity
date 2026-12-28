"use server";

import { refresh } from "next/cache";

import type { MessageKey } from "@/i18n/types";
import { ok, type ActionResult } from "@/lib/action-result";
import { arr, num, obj, str } from "@/lib/time/read";
import { changePeriodSchema, idList, OBJECT_ID, scheduleSchema, STANDARD_SHIFT_NAMES } from "@/lib/time/schemas";

import { actionContext, failFields, failWith, record, text } from "../action-helpers";
import { readSessionUncached } from "../session/store";
import { timeCall } from "../time-access";
import { companyClock } from "../time/load";
import { fieldMessages } from "../team-access";

/*
 * Scheduling (inventory-company-time §1.2–1.4). Cancel needs `scheduling_update` on the server
 * (not `scheduling_delete`), so its button and this action use the same key as Edit.
 */

async function today(): Promise<string> {
  const session = await readSessionUncached();
  return session ? companyClock(session).today : "";
}

function scheduleValues(values: Record<string, unknown>) {
  return {
    assigneeUserType: text(values.assigneeUserType, 2),
    assigneeId: text(values.assigneeId, 64),
    siteId: text(values.siteId, 64),
    shiftId: text(values.shiftId, 64),
    fromDate: text(values.fromDate, 10),
    toDate: text(values.toDate, 10),
    instructions: text(values.instructions, 5000),
  };
}

/** POST /scheduling/add-scheduling or PUT /scheduling/update-scheduling. */
export async function saveSchedule(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const values = record(input);
  const id = text(values.id, 64);
  const checked = scheduleSchema(await today(), Boolean(id)).safeParse(scheduleValues(values));
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const schedule = checked.data;
  const common = {
    siteId: schedule.siteId,
    shiftId: schedule.shiftId,
    assigneeId: schedule.assigneeId,
    fromDate: schedule.fromDate,
    toDate: schedule.toDate,
    instructions: idList(schedule.instructions),
  };
  if (id) {
    if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
    const result = await timeCall("scheduleEdit", "/scheduling/update-scheduling", { method: "PUT", body: { schedulingId: id, ...common } });
    if (!result.ok) return result;
    refresh();
    return ok(null, t("time.scheduling.saved"));
  }
  const result = await timeCall("scheduleAdd", "/scheduling/add-scheduling", {
    method: "POST",
    body: { ...common, assigneeUserType: Number(schedule.assigneeUserType) },
  });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.scheduling.added"));
}

/** PATCH /scheduling/cancel-scheduling: a cancelled schedule can't be turned back on. */
export async function cancelSchedule(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const result = await timeCall("scheduleEdit", "/scheduling/cancel-scheduling", { method: "PATCH", query: { schedulingId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.scheduling.cancelled"));
}

/** DELETE /scheduling/delete-scheduling: only before the first day. */
export async function deleteSchedule(input: unknown): Promise<ActionResult> {
  const { t } = await actionContext();
  const id = text(record(input).id, 64);
  if (!OBJECT_ID.test(id)) return failWith(t("time.errors.notFound"));
  const result = await timeCall("scheduleDelete", "/scheduling/delete-scheduling", { method: "DELETE", query: { schedulingId: id } });
  if (!result.ok) return result;
  refresh();
  return ok(null, t("time.scheduling.deleted"));
}

/** The server's reasons per person (`results[].error`) in plain words. */
const PERIOD_ERRORS: Record<string, MessageKey> = {
  No_schedule_to_change: "time.changePeriod.reasons.noSchedule",
  Multiple_schedules_overlap_period: "time.changePeriod.reasons.overlap",
  Cannot_change_started_scheduling: "time.changePeriod.reasons.started",
  Same_shift_already_exists_for_period: "time.changePeriod.reasons.sameShift",
  Cannot_change_past_period: "time.changePeriod.reasons.past",
  Cannot_change_to_past_time: "time.changePeriod.reasons.pastTime",
};

export type PeriodResult = { id: string; done: boolean; reason: string };

/** POST /scheduling/change-period: one answer per person. */
export async function changePeriod(input: unknown): Promise<ActionResult<{ results: PeriodResult[]; done: number; total: number }>> {
  const { t } = await actionContext();
  const values = record(input);
  const raw = {
    assigneeUserType: text(values.assigneeUserType, 2),
    siteId: text(values.siteId, 64),
    assigneeIds: text(values.assigneeIds, 5000),
    schedulingId: text(values.schedulingId, 64),
    fromDate: text(values.fromDate, 10),
    toDate: text(values.toDate, 10),
    shiftId: text(values.shiftId, 64),
    shiftName: text(values.shiftName, 60),
    startTime: text(values.startTime, 5),
    endTime: text(values.endTime, 5),
  };
  const checked = changePeriodSchema(await today()).safeParse(raw);
  if (!checked.success) return failFields(fieldMessages(checked.error.issues, t));
  const period = checked.data;
  const result = await timeCall("scheduleEdit", "/scheduling/change-period", {
    method: "POST",
    body: {
      assigneeIds: idList(period.assigneeIds),
      schedulingId: OBJECT_ID.test(period.schedulingId) ? period.schedulingId : undefined,
      siteId: period.siteId,
      assigneeUserType: Number(period.assigneeUserType),
      fromDate: period.fromDate,
      toDate: period.toDate,
      startTime: period.startTime,
      endTime: period.endTime,
      // Morning, Afternoon or Evening, as the old form sends (new times, or an existing shift with one of these names).
      shiftName: (STANDARD_SHIFT_NAMES as readonly string[]).includes(period.shiftName) ? period.shiftName : undefined,
    },
  });
  if (!result.ok) return result;
  const data = obj(result.data.data);
  const results = arr(data.results).map((entry) => {
    const row = obj(entry);
    const key = str(row.error).split(".").pop() ?? "";
    const reason = row.success === true ? "" : PERIOD_ERRORS[key] ? t(PERIOD_ERRORS[key]) : str(row.error) ? t("time.changePeriod.reasons.unknown") : "";
    return { id: str(row.assigneeId), done: row.success === true, reason };
  });
  refresh();
  return ok({ results, done: num(data.successCount) ?? 0, total: num(data.total) ?? results.length }, result.data.message);
}
