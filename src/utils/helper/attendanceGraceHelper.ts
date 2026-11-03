import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { CompnaySetting } from "../../models/SettingModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { SettingType } from "../enum";
import { getCompanyAttendanceTimezone } from "./userHelper";
import { resolveAttendanceZone } from "./attendanceDateHelper";

const DEFAULT_EARLY_CHECK_IN_MINUTES = 30;
const DEFAULT_AUTO_CHECKOUT_AFTER_SHIFT_MINUTES = 120;

export type CompanyGraceSettings = {
  earlyCheckInTime: number;
  autoCheckoutAfterShiftMinutes: number;
};

export type ShiftWindow = {
  shiftStart: Date;
  shiftEnd: Date;
};

export type ScheduleDayContext = {
  shiftWindow: ShiftWindow | null;
  startOfDay: Date;
  endOfDay: Date;
  zone: string;
};

export async function getCompanyGraceSettings(
  companyId: string | mongoose.Types.ObjectId
): Promise<CompanyGraceSettings> {
  const settings = await CompnaySetting.findOne({
    companyId,
    type: SettingType.ADTTENDANCEDAY,
    isDeleted: 0,
  })
    .select("earlyCheckInTime autoCheckoutAfterShiftMinutes")
    .lean();

  return {
    earlyCheckInTime: settings?.earlyCheckInTime ?? DEFAULT_EARLY_CHECK_IN_MINUTES,
    autoCheckoutAfterShiftMinutes:
      settings?.autoCheckoutAfterShiftMinutes ?? DEFAULT_AUTO_CHECKOUT_AFTER_SHIFT_MINUTES,
  };
}

const SHIFT_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** True when scheduling is linked to an active shift with valid start/end times. */
export function hasValidShiftTimes(
  startTime?: string | null,
  endTime?: string | null
): boolean {
  const start = startTime?.trim();
  const end = endTime?.trim();
  return !!(start && end && SHIFT_TIME_PATTERN.test(start) && SHIFT_TIME_PATTERN.test(end));
}

export function buildScheduledShiftWindow(
  dayKey: string,
  startTime: string,
  endTime: string,
  zone: string
): ShiftWindow {
  let shiftStart = moment.tz(`${dayKey} ${startTime}`, "YYYY-MM-DD HH:mm", zone);
  let shiftEnd = moment.tz(`${dayKey} ${endTime}`, "YYYY-MM-DD HH:mm", zone);

  if (!shiftEnd.isAfter(shiftStart)) {
    shiftEnd = shiftEnd.add(1, "day");
  }

  return {
    shiftStart: shiftStart.utc().toDate(),
    shiftEnd: shiftEnd.utc().toDate(),
  };
}

function isWithinCheckInWindow(
  checkInUtc: moment.Moment,
  shiftWindow: ShiftWindow,
  earlyCheckInMinutes: number
): boolean {
  const allowedStart = moment(getAllowedCheckInStart(shiftWindow.shiftStart, earlyCheckInMinutes));
  const shiftEnd = moment(shiftWindow.shiftEnd);
  return !checkInUtc.isBefore(allowedStart) && !checkInUtc.isAfter(shiftEnd);
}

export type SchedulingDateBounds = {
  fromDate: Date;
  toDate: Date;
};

/** True when a shift's schedule calendar day falls inside scheduling from/to (company TZ). */
export function isScheduleDayWithinSchedulingBounds(
  scheduleDayKey: string,
  bounds: SchedulingDateBounds,
  zone: string
): boolean {
  const dayStart = moment.tz(scheduleDayKey, "YYYY-MM-DD", zone).startOf("day");
  const schedFrom = moment.tz(moment(bounds.fromDate).valueOf(), zone).startOf("day");
  const schedTo = moment.tz(moment(bounds.toDate).valueOf(), zone).startOf("day");
  return dayStart.isSameOrAfter(schedFrom) && dayStart.isSameOrBefore(schedTo);
}

/** Company-local day bounds for the schedule day that owns `shiftStart`. */
export function getScheduleDayBoundsFromShiftStart(
  shiftStart: Date,
  zone: string
): { startOfDay: Date; endOfDay: Date } {
  const dayKey = moment.tz(shiftStart, zone).format("YYYY-MM-DD");
  return {
    startOfDay: moment.tz(dayKey, "YYYY-MM-DD", zone).startOf("day").toDate(),
    endOfDay: moment.tz(dayKey, "YYYY-MM-DD", zone).endOf("day").toDate(),
  };
}

export async function getScheduledShiftWindow(
  shiftId: mongoose.Types.ObjectId | string | null | undefined,
  companyTz: string,
  referenceUtc: moment.Moment
): Promise<ShiftWindow | null> {
  if (!shiftId || !mongoose.Types.ObjectId.isValid(String(shiftId))) {
    return null;
  }

  const shift = await Shifting.findOne({
    _id: shiftId,
    isDeleted: 0,
    isActive: 1,
  })
    .select("startTime endTime")
    .lean();

  if (!hasValidShiftTimes(shift?.startTime, shift?.endTime)) {
    return null;
  }

  const zone = resolveAttendanceZone(companyTz);
  const dayKey = moment.tz(referenceUtc.valueOf(), zone).format("YYYY-MM-DD");
  const startTime = shift.startTime.trim();
  const endTime = shift.endTime.trim();

  return buildScheduledShiftWindow(dayKey, startTime, endTime, zone);
}

/**
 * Resolve the scheduled shift window for a live check-in.
 * Overnight shifts (e.g. 23:35–06:00) may belong to the previous calendar day
 * when checking in after midnight but before shift end.
 */
export async function getScheduledShiftWindowForCheckIn(
  shiftId: mongoose.Types.ObjectId | string | null | undefined,
  companyTz: string,
  checkInUtc: moment.Moment,
  earlyCheckInMinutes: number,
  schedulingBounds?: SchedulingDateBounds | null
): Promise<ShiftWindow | null> {
  if (!shiftId || !mongoose.Types.ObjectId.isValid(String(shiftId))) {
    return null;
  }

  const shift = await Shifting.findOne({
    _id: shiftId,
    isDeleted: 0,
    isActive: 1,
  })
    .select("startTime endTime")
    .lean();

  if (!hasValidShiftTimes(shift?.startTime, shift?.endTime)) {
    return null;
  }

  const zone = resolveAttendanceZone(companyTz);
  const startTime = shift.startTime.trim();
  const endTime = shift.endTime.trim();
  const checkIn = moment(checkInUtc.valueOf());
  const localDay = moment.tz(checkInUtc.valueOf(), zone);
  const todayKey = localDay.format("YYYY-MM-DD");
  const yesterdayKey = localDay.clone().subtract(1, "day").format("YYYY-MM-DD");

  const isDayAllowed = (dayKey: string) =>
    !schedulingBounds || isScheduleDayWithinSchedulingBounds(dayKey, schedulingBounds, zone);

  const tryMatchingWindow = (dayKey: string): ShiftWindow | null => {
    if (!isDayAllowed(dayKey)) {
      return null;
    }
    const window = buildScheduledShiftWindow(dayKey, startTime, endTime, zone);
    if (isWithinCheckInWindow(checkIn, window, earlyCheckInMinutes)) {
      return window;
    }
    return null;
  };

  const todayMatch = tryMatchingWindow(todayKey);
  if (todayMatch) {
    return todayMatch;
  }

  const yesterdayMatch = tryMatchingWindow(yesterdayKey);
  if (yesterdayMatch) {
    return yesterdayMatch;
  }

  if (isDayAllowed(todayKey)) {
    return buildScheduledShiftWindow(todayKey, startTime, endTime, zone);
  }
  if (isDayAllowed(yesterdayKey)) {
    return buildScheduledShiftWindow(yesterdayKey, startTime, endTime, zone);
  }

  return buildScheduledShiftWindow(todayKey, startTime, endTime, zone);
}

/** Shift window + company-local schedule day bounds for linking daily attendance. */
export async function resolveScheduleDayContextForCheckIn(params: {
  shiftId: mongoose.Types.ObjectId | string | null | undefined;
  companyTz: string;
  checkInUtc: moment.Moment;
  earlyCheckInMinutes: number;
  schedulingBounds?: SchedulingDateBounds | null;
}): Promise<{ shiftWindow: ShiftWindow; startOfDay: Date; endOfDay: Date; zone: string } | null> {
  const zone = resolveAttendanceZone(params.companyTz);
  const shiftWindow = await getScheduledShiftWindowForCheckIn(
    params.shiftId,
    params.companyTz,
    params.checkInUtc,
    params.earlyCheckInMinutes,
    params.schedulingBounds
  );
  if (!shiftWindow) {
    return null;
  }

  const { startOfDay, endOfDay } = getScheduleDayBoundsFromShiftStart(shiftWindow.shiftStart, zone);
  return { shiftWindow, startOfDay, endOfDay, zone };
}

/** Schedule day from scheduling + reference instant (overnight shifts use shift-start date). */
export async function resolveScheduleDayContextFromScheduling(params: {
  schedulingId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  companyTz: string;
  referenceInstant: Date | moment.Moment;
  earlyCheckInMinutes?: number;
}): Promise<ScheduleDayContext | null> {
  const scheduling = await Scheduling.findOne({
    _id: params.schedulingId,
    companyId: params.companyId,
    isDeleted: 0,
  })
    .select("shiftId fromDate toDate")
    .lean();

  if (!scheduling?.shiftId) {
    return null;
  }

  let earlyCheckInMinutes = params.earlyCheckInMinutes;
  if (earlyCheckInMinutes == null) {
    const grace = await getCompanyGraceSettings(params.companyId);
    earlyCheckInMinutes = grace.earlyCheckInTime;
  }

  const resolved = await resolveScheduleDayContextForCheckIn({
    shiftId: String(scheduling.shiftId),
    companyTz: params.companyTz,
    checkInUtc: moment.utc(moment(params.referenceInstant).valueOf()),
    earlyCheckInMinutes,
    schedulingBounds: { fromDate: scheduling.fromDate, toDate: scheduling.toDate },
  });

  if (!resolved) {
    return null;
  }

  return {
    shiftWindow: resolved.shiftWindow,
    startOfDay: resolved.startOfDay,
    endOfDay: resolved.endOfDay,
    zone: resolved.zone,
  };
}

/** Approval / pending flows — shift schedule day when configured, else calendar day fallback. */
export async function resolveApprovalScheduleDayContext(params: {
  schedulingId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  companyTz: string;
  referenceInstant: Date | moment.Moment;
}): Promise<ScheduleDayContext> {
  const fromShift = await resolveScheduleDayContextFromScheduling(params);
  if (fromShift) {
    return fromShift;
  }

  const zone = resolveAttendanceZone(params.companyTz);
  const instantMs = moment(params.referenceInstant).valueOf();
  return {
    shiftWindow: null,
    startOfDay: moment.tz(instantMs, zone).startOf("day").toDate(),
    endOfDay: moment.tz(instantMs, zone).endOf("day").toDate(),
    zone,
  };
}

/** True when a session check-in falls inside the shift window for a schedule calendar day. */
export function attendanceSessionBelongsToScheduleDay(
  checkIn: Date,
  scheduleDayStart: Date,
  shiftStartTime: string,
  shiftEndTime: string,
  zone: string
): boolean {
  const dayKey = moment.tz(scheduleDayStart, zone).format("YYYY-MM-DD");
  const window = buildScheduledShiftWindow(
    dayKey,
    shiftStartTime.trim(),
    shiftEndTime.trim(),
    zone
  );
  const checkInMoment = moment(checkIn);
  return (
    checkInMoment.isSameOrAfter(moment(window.shiftStart)) &&
    checkInMoment.isSameOrBefore(moment(window.shiftEnd))
  );
}

export function filterAttendanceSessionsForScheduleDay<
  T extends { checkIn: Date | string; _id?: mongoose.Types.ObjectId | string }
>(
  sessions: T[],
  scheduleDayStart: Date,
  shiftStartTime: string | null | undefined,
  shiftEndTime: string | null | undefined,
  zone: string
): T[] {
  if (!hasValidShiftTimes(shiftStartTime, shiftEndTime)) {
    return sessions;
  }

  return sessions.filter((session) =>
    attendanceSessionBelongsToScheduleDay(
      new Date(session.checkIn),
      scheduleDayStart,
      shiftStartTime!.trim(),
      shiftEndTime!.trim(),
      zone
    )
  );
}

export type ShiftWindowViolation = "before_start" | "after_end";

/** Earliest allowed check-in instant (shift start minus early check-in allowance). */
export function getAllowedCheckInStart(shiftStart: Date, earlyCheckInMinutes: number): Date {
  return moment(shiftStart).subtract(earlyCheckInMinutes, "minutes").toDate();
}

export type CheckInWindowViolation = "before_early_allowance" | "after_end";

/** Check-in window: from (shiftStart - early allowance) through shiftEnd. */
export function getCheckInWindowViolation(
  checkInUtc: Date,
  shiftWindow: ShiftWindow,
  earlyCheckInMinutes: number
): CheckInWindowViolation | null {
  const allowedStart = getAllowedCheckInStart(shiftWindow.shiftStart, earlyCheckInMinutes);
  const action = moment(checkInUtc);

  if (action.isBefore(moment(allowedStart))) {
    return "before_early_allowance";
  }
  if (action.isAfter(moment(shiftWindow.shiftEnd))) {
    return "after_end";
  }
  return null;
}

/** Returns how the action time falls outside the scheduled shift window, or null if inside. */
export function getShiftWindowViolation(
  actionUtc: Date,
  shiftWindow: ShiftWindow
): ShiftWindowViolation | null {
  const action = moment(actionUtc);
  if (action.isBefore(moment(shiftWindow.shiftStart))) {
    return "before_start";
  }
  if (action.isAfter(moment(shiftWindow.shiftEnd))) {
    return "after_end";
  }
  return null;
}

export function isLateCheckIn(checkInUtc: Date, shiftStart: Date, graceMinutes: number): boolean {
  const graceEnd = moment(shiftStart).add(graceMinutes, "minutes");
  return moment(checkInUtc).isAfter(graceEnd);
}

/** True when check-in is after the scheduled shift start, before any grace is applied. */
export function isLateCheckInAfterShiftStart(checkInUtc: Date, shiftStart: Date): boolean {
  return moment(checkInUtc).isAfter(moment(shiftStart));
}

/**
 * Early check-out approval when leaving more than `graceMinutes` before scheduled shift end.
 * (Checkout at/after shift end is not early — e.g. shift ends 5 PM, checkout 5:15 PM is not early.)
 */
export function isEarlyCheckOut(checkOutUtc: Date, shiftEnd: Date, graceMinutes: number): boolean {
  const minutesBeforeShiftEnd = moment(shiftEnd).diff(moment(checkOutUtc), "minutes");
  return minutesBeforeShiftEnd > graceMinutes;
}

/** Minutes before scheduled shift end (matches scheduled vs actual in approval UI). */
export function minutesEarlyFromShiftEnd(checkOutUtc: Date, shiftEnd: Date): number {
  return Math.max(0, moment(shiftEnd).diff(moment(checkOutUtc), "minutes"));
}

export function minutesAfterGrace(checkInUtc: Date, shiftStart: Date, graceMinutes: number): number {
  const graceEnd = moment(shiftStart).add(graceMinutes, "minutes");
  return Math.max(0, moment(checkInUtc).diff(graceEnd, "minutes"));
}

/** Minutes late compared to scheduled shift start (matches scheduled vs actual in approval UI). */
export function minutesLateFromShiftStart(checkInUtc: Date, shiftStart: Date): number {
  return Math.max(0, moment(checkInUtc).diff(moment(shiftStart), "minutes"));
}

export function minutesBeforeGrace(checkOutUtc: Date, shiftEnd: Date, graceMinutes: number): number {
  const graceStart = moment(shiftEnd).subtract(graceMinutes, "minutes");
  return Math.max(0, moment(graceStart).diff(checkOutUtc, "minutes"));
}

/** Minutes past the grace end. At least 1 when the check-in is late by less than a full minute. */
export function lateMinutesBeyondGrace(checkInUtc: Date, shiftStart: Date, graceMinutes: number): number {
  if (!isLateCheckIn(checkInUtc, shiftStart, graceMinutes)) return 0;
  const minutes = minutesAfterGrace(checkInUtc, shiftStart, graceMinutes);
  return minutes > 0 ? minutes : 1;
}

/** Minutes before the early-checkout grace start. At least 1 when early by less than a full minute. */
export function earlyMinutesBeyondGrace(checkOutUtc: Date, shiftEnd: Date, graceMinutes: number): number {
  if (!isEarlyCheckOut(checkOutUtc, shiftEnd, graceMinutes)) return 0;
  const minutes = minutesBeforeGrace(checkOutUtc, shiftEnd, graceMinutes);
  return minutes > 0 ? minutes : 1;
}

/**
 * Schedule the guard opens for check-in.
 * An open session wins. Otherwise the shift whose check-in window contains now.
 */
export async function findScheduleTheGuardOpens(params: {
  companyId: string | mongoose.Types.ObjectId;
  guardId: string | mongoose.Types.ObjectId;
}): Promise<{ schedulingId: string; siteId: string | null } | null> {
  const companyId = String(params.companyId);
  const guardId = String(params.guardId);

  const openAttendance = await Attendance.findOne({
    userId: guardId,
    checkOut: null,
    autoCheckedOut: false,
    isDeleted: 0,
  })
    .sort({ checkIn: -1 })
    .select("schedulingId")
    .lean();

  if (openAttendance?.schedulingId) {
    const openSchedule = await Scheduling.findOne({
      _id: openAttendance.schedulingId,
      assigneeId: guardId,
      companyId,
      isDeleted: 0,
      isCancel: 1,
    })
      .select("siteManagementId")
      .lean();
    if (openSchedule) {
      return {
        schedulingId: String(openSchedule._id),
        siteId: openSchedule.siteManagementId ? String(openSchedule.siteManagementId) : null,
      };
    }
  }

  const companyTz = await getCompanyAttendanceTimezone(companyId);
  const zone = resolveAttendanceZone(companyTz);
  const startOfDay = moment.tz(zone).startOf("day").utc().toDate();
  const endOfDay = moment.tz(zone).endOf("day").utc().toDate();
  const schedules = await Scheduling.find({
    assigneeId: guardId,
    companyId,
    isDeleted: 0,
    isCancel: 1,
    fromDate: { $lte: endOfDay },
    toDate: { $gte: startOfDay },
  })
    .sort({ fromDate: 1, createdAt: 1 })
    .select("siteManagementId shiftId fromDate toDate")
    .lean();

  if (!schedules.length) return null;

  const graceSettings = await getCompanyGraceSettings(companyId);
  const now = moment.utc();
  for (const schedule of schedules) {
    if (!schedule.shiftId) continue;
    const shiftWindow = await getScheduledShiftWindowForCheckIn(
      String(schedule.shiftId),
      companyTz,
      now,
      graceSettings.earlyCheckInTime,
      { fromDate: schedule.fromDate, toDate: schedule.toDate }
    );
    if (!shiftWindow) continue;
    if (!getCheckInWindowViolation(now.toDate(), shiftWindow, graceSettings.earlyCheckInTime)) {
      return {
        schedulingId: String(schedule._id),
        siteId: schedule.siteManagementId ? String(schedule.siteManagementId) : null,
      };
    }
  }

  const fallback = schedules[0];
  return {
    schedulingId: String(fallback._id),
    siteId: fallback.siteManagementId ? String(fallback.siteManagementId) : null,
  };
}
