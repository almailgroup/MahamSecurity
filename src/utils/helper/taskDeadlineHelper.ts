import moment from "moment-timezone";
import mongoose from "mongoose";
import { Scheduling } from "../../models/schedulingModel";
import { TaskStatus, UserType } from "../enum";
import { getCompanyAttendanceTimezone, getShiftEndTimeForDay } from "./userHelper";
import { getCompanyGraceSettings } from "./attendanceGraceHelper";

const OPEN_TASK_STATUSES = new Set<number>([
  TaskStatus.PENDING,
  TaskStatus.IN_PROGRESS,
  TaskStatus.RESCHEDULED,
]);

/**
 * Site deadline = end of company-local day for the task date (endDate / startDate).
 * Guard deadline = shift checkout (end) on the task day + autoCheckoutAfterShiftMinutes.
 * Does not persist Incomplete — callers use this for display / overdue checks only.
 */
export async function computeScheduledTaskDeadlineAt(
  task: {
    userType?: number;
    endDate?: Date | string | null;
    startDate?: Date | string | null;
    scheduleId?: mongoose.Types.ObjectId | string | null;
  },
  companyId: string | mongoose.Types.ObjectId,
  options?: {
    timezone?: string;
    graceMinutes?: number;
    scheduleShiftCache?: Map<string, { startTime?: string; endTime?: string; companyId?: any } | null>;
  }
): Promise<Date | null> {
  const timezone =
    options?.timezone || (await getCompanyAttendanceTimezone(String(companyId))) || "UTC";
  const taskUserType = Number(task.userType);

  if (taskUserType === UserType.SITE_SUPERVISOR) {
    const taskDay = task.endDate || task.startDate;
    if (!taskDay) return null;
    return moment.tz(taskDay, timezone).endOf("day").toDate();
  }

  // Guard (or default): prefer shift checkout + grace; fall back to end of task day
  const fallbackDeadline = (): Date | null => {
    const day = task.endDate || task.startDate;
    if (!day) return null;
    return moment.tz(day, timezone).endOf("day").toDate();
  };

  let graceMinutes = options?.graceMinutes;
  if (graceMinutes === undefined) {
    const grace = await getCompanyGraceSettings(companyId);
    graceMinutes = grace.autoCheckoutAfterShiftMinutes;
  }

  const scheduleId = task.scheduleId ? String(task.scheduleId) : "";
  if (!scheduleId) {
    return fallbackDeadline();
  }

  let shift: { startTime?: string; endTime?: string } | null | undefined =
    options?.scheduleShiftCache?.get(scheduleId);

  if (shift === undefined) {
    const schedule = await Scheduling.findOne({ _id: scheduleId, isDeleted: 0 })
      .populate("shiftId", "startTime endTime")
      .lean();
    const shiftDoc = schedule?.shiftId as any;
    shift =
      shiftDoc && shiftDoc.startTime && shiftDoc.endTime
        ? { startTime: shiftDoc.startTime, endTime: shiftDoc.endTime }
        : null;
    options?.scheduleShiftCache?.set(scheduleId, shift);
  }

  if (!shift?.startTime || !shift?.endTime) {
    return fallbackDeadline();
  }

  // Always use the scheduled task's calendar day (updated on reschedule), not "today"
  const taskDay = task.startDate || task.endDate;
  if (!taskDay) return fallbackDeadline();
  const taskDayStart = moment.tz(taskDay, timezone).startOf("day");

  const shiftEnd = getShiftEndTimeForDay(shift.startTime, shift.endTime, taskDayStart, timezone);
  if (!shiftEnd) {
    return fallbackDeadline();
  }

  return shiftEnd.clone().add(graceMinutes || 0, "minutes").toDate();
}

export function isOpenTaskStatus(status?: number | null): boolean {
  return status != null && OPEN_TASK_STATUSES.has(Number(status));
}

export function isPastDeadline(deadlineAt: Date | null | undefined, now: Date = new Date()): boolean {
  if (!deadlineAt) return false;
  return now.getTime() > new Date(deadlineAt).getTime();
}

export async function attachDeadlineAtToScheduledTasks(
  tasks: any[],
  companyId: string | mongoose.Types.ObjectId
): Promise<any[]> {
  if (!Array.isArray(tasks) || tasks.length === 0) return tasks || [];

  const timezone = (await getCompanyAttendanceTimezone(String(companyId))) || "UTC";
  const grace = await getCompanyGraceSettings(companyId);
  const scheduleShiftCache = new Map<string, { startTime?: string; endTime?: string } | null>();

  return Promise.all(
    tasks.map(async (task) => {
      const deadlineAt = await computeScheduledTaskDeadlineAt(task, companyId, {
        timezone,
        graceMinutes: grace.autoCheckoutAfterShiftMinutes,
        scheduleShiftCache,
      });
      return {
        ...task,
        deadlineAt: deadlineAt ? deadlineAt.toISOString() : null,
      };
    })
  );
}
