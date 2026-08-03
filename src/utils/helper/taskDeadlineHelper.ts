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
 * Site deadline = scheduled task endDate.
 * Guard deadline = shift checkout (end) on the task day + autoCheckoutAfterShiftMinutes.
 * Does not persist Incomplete — callers use this for display / overdue checks only.
 */
export async function computeScheduledTaskDeadlineAt(
  task: {
    userType?: number;
    endDate?: Date | string | null;
    startDate?: Date | string | null;
    scheduleId?: mongoose.Types.ObjectId | string | null;
    status?: number;
    attempts?: any[];
  },
  companyId: string | mongoose.Types.ObjectId,
  options?: {
    timezone?: string;
    graceMinutes?: number;
    scheduleShiftCache?: Map<string, { startTime?: string; endTime?: string; companyId?: any } | null>;
  }
): Promise<Date | null> {
  if (!task?.endDate && task.userType === UserType.SITES) {
    return null;
  }

  if (task.userType === UserType.SITES) {
    return task.endDate ? new Date(task.endDate) : null;
  }

  // Guard (or default): prefer shift checkout + grace; fall back to endDate
  const timezone =
    options?.timezone || (await getCompanyAttendanceTimezone(String(companyId))) || "UTC";

  let graceMinutes = options?.graceMinutes;
  if (graceMinutes === undefined) {
    const grace = await getCompanyGraceSettings(companyId);
    graceMinutes = grace.autoCheckoutAfterShiftMinutes;
  }

  const scheduleId = task.scheduleId ? String(task.scheduleId) : "";
  if (!scheduleId) {
    return task.endDate ? new Date(task.endDate) : null;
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
    return task.endDate ? new Date(task.endDate) : null;
  }

  // Rescheduled / retry attempts: deadline against today's shift; else original start day
  const isRetryAttempt =
    task.status === TaskStatus.RESCHEDULED || (task.attempts?.length || 0) > 1;
  const taskDayStart = isRetryAttempt
    ? moment.tz(timezone).startOf("day")
    : moment.tz(task.startDate || task.endDate, timezone);

  const shiftEnd = getShiftEndTimeForDay(shift.startTime, shift.endTime, taskDayStart, timezone);
  if (!shiftEnd) {
    return task.endDate ? new Date(task.endDate) : null;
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
