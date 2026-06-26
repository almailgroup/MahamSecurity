import moment from "moment-timezone";
import mongoose from "mongoose";
import { CompnaySetting } from "../../models/SettingModel";
import { Shifting } from "../../models/shiftingModel";
import { SettingType } from "../enum";
import { resolveAttendanceZone } from "./attendanceDateHelper";

const DEFAULT_LATE_GRACE_MINUTES = 15;
const DEFAULT_EARLY_CHECK_IN_MINUTES = 30;
const DEFAULT_EARLY_CHECK_OUT_MINUTES = 15;
const DEFAULT_AUTO_CHECKOUT_AFTER_SHIFT_MINUTES = 120;

export type CompanyGraceSettings = {
  lateCheckInTime: number;
  earlyCheckInTime: number;
  earlyCheckOutTime: number;
  autoCheckoutAfterShiftMinutes: number;
};

export type ShiftWindow = {
  shiftStart: Date;
  shiftEnd: Date;
};

export async function getCompanyGraceSettings(
  companyId: string | mongoose.Types.ObjectId
): Promise<CompanyGraceSettings> {
  const settings = await CompnaySetting.findOne({
    companyId,
    type: SettingType.ADTTENDANCEDAY,
    isDeleted: 0,
  })
    .select("lateCheckInTime earlyCheckInTime earlyCheckOutTime autoCheckoutAfterShiftMinutes")
    .lean();

  return {
    lateCheckInTime: settings?.lateCheckInTime ?? DEFAULT_LATE_GRACE_MINUTES,
    earlyCheckInTime: settings?.earlyCheckInTime ?? DEFAULT_EARLY_CHECK_IN_MINUTES,
    earlyCheckOutTime: settings?.earlyCheckOutTime ?? DEFAULT_EARLY_CHECK_OUT_MINUTES,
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

/** Late when check-in is after scheduled shift start (no grace). Used for dashboard/list on-time vs late. */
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
