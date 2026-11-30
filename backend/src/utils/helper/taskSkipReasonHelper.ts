import mongoose from "mongoose";
import moment from "moment-timezone";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { Task } from "../../models/taskModel";
import { User } from "../../models/userModel";
import { HolidaySetting } from "../../models/holidaySettingModel";
import {
  LeaveDurationType,
  TaskActiveStatus,
  TaskSkipReason,
  TaskStatus,
  TaskType,
  UserType,
} from "../enum";
import { getCompanyAttendanceTimezone } from "./userHelper";
import {
  guardHasCheckedInOnDay,
  sendGuardTaskScheduledNotification,
} from "./guardScheduledTaskNotificationHelper";
import { normalizeJoinDateToStoredInstant } from "./attendanceDateHelper";
import {
  findApprovedLeaveForGuardDate,
  getLeaveDayEntryForDate,
} from "./dailyAttendanceHelper";
import { isGuardUserWeekoffOnDate } from "./weekoffPlanHelper";

export type GuardTaskDayFlags = {
  skipReason: TaskSkipReason | null;
  halfDayLeave: boolean;
};

export const hasTaskSkipReason = (row: { skipReason?: number | null } | null | undefined): boolean =>
  row?.skipReason === TaskSkipReason.LEAVE ||
  row?.skipReason === TaskSkipReason.HOLIDAY ||
  row?.skipReason === TaskSkipReason.WEEK_OFF;

/** Resolve leave / holiday / week-off for a guard task day. Priority: full-day leave, holiday, week-off. */
export async function getGuardTaskDayFlags(
  guardUserId: mongoose.Types.ObjectId,
  companyUserId: mongoose.Types.ObjectId,
  date: Date,
  timezone: string
): Promise<GuardTaskDayFlags> {
  const startOfDay = moment.tz(moment(date).valueOf(), timezone).startOf("day").toDate();
  const endOfDay = moment.tz(moment(date).valueOf(), timezone).endOf("day").toDate();

  const [holiday, leave, onWeekoff] = await Promise.all([
    HolidaySetting.findOne({
      user: companyUserId,
      date: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: 0,
    }).lean(),
    findApprovedLeaveForGuardDate(guardUserId, startOfDay, endOfDay),
    isGuardUserWeekoffOnDate(guardUserId, startOfDay, timezone),
  ]);

  let halfDayLeave = false;
  let fullDayLeave = false;
  if (leave) {
    const leaveDay = getLeaveDayEntryForDate(leave as any, startOfDay, timezone);
    const duration = Number(leaveDay?.durationType ?? LeaveDurationType.FULL_DAY);
    if (duration === LeaveDurationType.FIRST_HALF || duration === LeaveDurationType.SECOND_HALF) {
      halfDayLeave = true;
    } else {
      fullDayLeave = true;
    }
  }

  let skipReason: TaskSkipReason | null = null;
  if (fullDayLeave) skipReason = TaskSkipReason.LEAVE;
  else if (holiday) skipReason = TaskSkipReason.HOLIDAY;
  else if (onWeekoff) skipReason = TaskSkipReason.WEEK_OFF;

  return { skipReason, halfDayLeave: halfDayLeave && !skipReason };
}

/** True when the day should not be treated as a working task day (schedule picker / availability). */
export async function isGuardUnavailableForTaskOnDate(
  guardUserId: mongoose.Types.ObjectId,
  companyUserId: mongoose.Types.ObjectId,
  date: Date,
  timezone: string
): Promise<boolean> {
  const flags = await getGuardTaskDayFlags(guardUserId, companyUserId, date, timezone);
  return flags.skipReason != null;
}

const canMutatePendingSkipRow = (row: {
  status?: number;
  incompletePenaltyDecision?: number | null;
}) =>
  Number(row.status) === TaskStatus.PENDING &&
  (row.incompletePenaltyDecision == null || row.incompletePenaltyDecision === undefined);

/**
 * When leave / holiday / week-off changes, update still-pending scheduled rows for that guard+day.
 * Does not touch started, completed, rescheduled, or canceled rows.
 */
export async function syncPendingScheduledTasksForGuardDate(options: {
  guardUserId: mongoose.Types.ObjectId | string;
  companyUserId: mongoose.Types.ObjectId | string;
  date: Date;
  timezone?: string;
  notifyOnBecomeWorking?: boolean;
}): Promise<void> {
  const guardUserId = new mongoose.Types.ObjectId(String(options.guardUserId));
  const companyUserId = new mongoose.Types.ObjectId(String(options.companyUserId));
  const timezone =
    options.timezone || (await getCompanyAttendanceTimezone(String(companyUserId)));
  const dayStart = moment.tz(moment(options.date).valueOf(), timezone).startOf("day");
  const dayEnd = dayStart.clone().endOf("day");
  const startDate = dayStart.toDate();
  const endDate = dayEnd.toDate();
  const todayKey = moment.tz(timezone).format("YYYY-MM-DD");
  const dayKey = dayStart.format("YYYY-MM-DD");
  const isPastDay = dayKey < todayKey;

  const flags = await getGuardTaskDayFlags(guardUserId, companyUserId, startDate, timezone);

  const rows = await ScheduledTask.find({
    guardId: guardUserId,
    userType: UserType.GUARD,
    isDeleted: 0,
    status: TaskStatus.PENDING,
    startDate: { $gte: startDate, $lte: endDate },
  });

  for (const row of rows) {
    if (!canMutatePendingSkipRow(row)) continue;

    const hadSkip = hasTaskSkipReason(row);
    const nextSkip = flags.skipReason;
    const nextHalf = !!flags.halfDayLeave;

    if (hadSkip && !nextSkip) {
      if (isPastDay) continue;
      row.skipReason = null;
      row.halfDayLeave = nextHalf;
      await row.save();
      if (options.notifyOnBecomeWorking !== false) {
        const alreadyCheckedIn = await guardHasCheckedInOnDay(guardUserId, startDate, endDate);
        if (alreadyCheckedIn) {
          await sendGuardTaskScheduledNotification({
            scheduledTaskId: row._id.toString(),
            guardId: String(guardUserId),
            senderId: String(companyUserId),
          });
        }
      }
      continue;
    }

    if (!hadSkip && nextSkip) {
      row.skipReason = nextSkip;
      row.halfDayLeave = false;
      await row.save();
      continue;
    }

    if (hadSkip && nextSkip && row.skipReason !== nextSkip) {
      row.skipReason = nextSkip;
      row.halfDayLeave = false;
      await row.save();
      continue;
    }

    if (!hadSkip && !nextSkip && !!row.halfDayLeave !== nextHalf) {
      row.halfDayLeave = nextHalf;
      await row.save();
    }
  }
}

export async function syncPendingScheduledTasksForGuardDates(options: {
  guardUserId: mongoose.Types.ObjectId | string;
  companyUserId: mongoose.Types.ObjectId | string;
  dates: Date[];
  timezone?: string;
}): Promise<void> {
  const timezone =
    options.timezone ||
    (await getCompanyAttendanceTimezone(String(options.companyUserId)));
  const seen = new Set<string>();
  for (const date of options.dates) {
    const key = moment.tz(moment(date).valueOf(), timezone).format("YYYY-MM-DD");
    if (seen.has(key)) continue;
    seen.add(key);
    await syncPendingScheduledTasksForGuardDate({
      guardUserId: options.guardUserId,
      companyUserId: options.companyUserId,
      date,
      timezone,
    });
  }
}

/** Recompute skip flags for every pending guard task on a company calendar day (holiday changes). */
export async function syncPendingScheduledTasksForCompanyDate(options: {
  companyUserId: mongoose.Types.ObjectId | string;
  date: Date;
  timezone?: string;
}): Promise<void> {
  const companyUserId = new mongoose.Types.ObjectId(String(options.companyUserId));
  const timezone =
    options.timezone || (await getCompanyAttendanceTimezone(String(companyUserId)));
  const dayStart = moment.tz(moment(options.date).valueOf(), timezone).startOf("day").toDate();
  const dayEnd = moment.tz(moment(options.date).valueOf(), timezone).endOf("day").toDate();

  const guardIds = await User.distinct("_id", {
    companyId: companyUserId,
    userType: UserType.GUARD,
    isDeleted: 0,
  });
  if (!guardIds.length) return;

  const rows = await ScheduledTask.find({
    guardId: { $in: guardIds },
    userType: UserType.GUARD,
    isDeleted: 0,
    status: TaskStatus.PENDING,
    startDate: { $gte: dayStart, $lte: dayEnd },
  }).select("guardId");

  const seenGuards = new Set<string>();
  for (const row of rows) {
    const gid = String(row.guardId);
    if (seenGuards.has(gid)) continue;
    seenGuards.add(gid);
    await syncPendingScheduledTasksForGuardDate({
      guardUserId: gid,
      companyUserId,
      date: dayStart,
      timezone,
    });
  }
}

/** After week-off changes, refresh all future pending rows for that guard. */
export async function syncFuturePendingSkippedFlagsForGuard(options: {
  guardUserId: mongoose.Types.ObjectId | string;
  companyUserId: mongoose.Types.ObjectId | string;
  timezone?: string;
}): Promise<void> {
  const guardUserId = new mongoose.Types.ObjectId(String(options.guardUserId));
  const companyUserId = new mongoose.Types.ObjectId(String(options.companyUserId));
  const timezone =
    options.timezone || (await getCompanyAttendanceTimezone(String(companyUserId)));
  const todayStart = moment.tz(timezone).startOf("day").toDate();

  const rows = await ScheduledTask.find({
    guardId: guardUserId,
    userType: UserType.GUARD,
    isDeleted: 0,
    status: TaskStatus.PENDING,
    startDate: { $gte: todayStart },
  }).select("startDate");

  const dates = rows.map((r) => r.startDate).filter(Boolean) as Date[];
  await syncPendingScheduledTasksForGuardDates({
    guardUserId,
    companyUserId,
    dates,
    timezone,
  });
}

/**
 * One-time style backfill: for active guard tasks, insert skipped rows for past/today
 * leave-holiday-weekoff days that have no scheduled task yet. Does not invent normal working-day tasks.
 */
export async function backfillSkippedScheduledTasksForCompany(
  companyUserId: mongoose.Types.ObjectId,
  timezone: string
): Promise<number> {
  const today = moment.tz(timezone).startOf("day");
  const endOfToday = today.clone().endOf("day").toDate();

  const guardIds = await User.distinct("_id", {
    companyId: companyUserId,
    userType: UserType.GUARD,
    isActive: 1,
    isDeleted: 0,
  });
  if (!guardIds.length) return 0;

  const activeTasks = await Task.find({
    type: { $in: [TaskType.DAILY, TaskType.ONE_TIME, TaskType.WEEKLY] },
    guardId: { $in: guardIds },
    userType: UserType.GUARD,
    startDate: { $lte: endOfToday },
    endDate: { $gte: normalizeJoinDateToStoredInstant(today.format("YYYY-MM-DD"), timezone) },
    status: TaskActiveStatus.ACTIVE,
    isDeleted: 0,
  }).lean();

  let created = 0;
  for (const task of activeTasks) {
    const taskStart = moment.tz(moment(task.startDate).valueOf(), timezone).startOf("day");
    const taskEnd = moment.tz(moment(task.endDate).valueOf(), timezone).startOf("day");
    const rangeEnd = moment.min(taskEnd, today);
    for (let cursor = taskStart.clone(); cursor.isSameOrBefore(rangeEnd, "day"); cursor.add(1, "day")) {
      if (task.type === TaskType.WEEKLY) {
        if (!task.daysOfWeek || !task.daysOfWeek.includes(cursor.day())) continue;
      }
      if (task.type === TaskType.ONE_TIME) {
        // Only the execution day (today if within range) — do not invent a row per day in the range.
        if (!cursor.isSame(today, "day")) continue;
      }

      const dayStart = cursor.clone().startOf("day").toDate();
      const dayEnd = cursor.clone().endOf("day").toDate();
      const exists = await ScheduledTask.exists({
        taskId: task._id,
        isDeleted: 0,
        startDate: { $gte: dayStart, $lte: dayEnd },
      });
      if (exists) continue;

      const flags = await getGuardTaskDayFlags(
        task.guardId as mongoose.Types.ObjectId,
        companyUserId,
        dayStart,
        timezone
      );
      if (!flags.skipReason) continue;

      await ScheduledTask.create({
        guardId: task.guardId,
        siteSupervisorId: null,
        siteManagementId: task.siteManagementId ?? null,
        scheduleId: task.scheduleId ?? null,
        taskId: task._id,
        startDate: dayStart,
        endDate: dayEnd,
        type: task.type,
        userType: UserType.GUARD,
        status: TaskStatus.PENDING,
        skipReason: flags.skipReason,
        halfDayLeave: false,
        attempts: [
          {
            attemptNumber: 1,
            status: TaskStatus.PENDING,
            statusHistory: [{ status: TaskStatus.PENDING, documents: [], changedAt: new Date() }],
          },
        ],
        isDeleted: 0,
      });
      created += 1;
    }
  }
  return created;
}
