import moment from "moment-timezone";
import mongoose from "mongoose";
import { CompnaySetting } from "../../models/SettingModel";
import { Shifting } from "../../models/shiftingModel";
import { SettingType } from "../enum";
import { resolveAttendanceZone } from "./attendanceDateHelper";

const DEFAULT_GRACE_MINUTES = 15;

export type CompanyGraceSettings = {
  lateCheckInTime: number;
  earlyCheckOutTime: number;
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
    .select("lateCheckInTime earlyCheckOutTime")
    .lean();

  return {
    lateCheckInTime: settings?.lateCheckInTime ?? DEFAULT_GRACE_MINUTES,
    earlyCheckOutTime: settings?.earlyCheckOutTime ?? DEFAULT_GRACE_MINUTES,
  };
}

export async function getScheduledShiftWindow(
  shiftId: mongoose.Types.ObjectId | string,
  companyTz: string,
  referenceUtc: moment.Moment
): Promise<ShiftWindow | null> {
  const shift = await Shifting.findById(shiftId).select("startTime endTime").lean();
  if (!shift?.startTime || !shift?.endTime) {
    return null;
  }

  const zone = resolveAttendanceZone(companyTz);
  const dayKey = moment.tz(referenceUtc.valueOf(), zone).format("YYYY-MM-DD");

  let shiftStart = moment.tz(`${dayKey} ${shift.startTime}`, "YYYY-MM-DD HH:mm", zone);
  let shiftEnd = moment.tz(`${dayKey} ${shift.endTime}`, "YYYY-MM-DD HH:mm", zone);

  if (!shiftEnd.isAfter(shiftStart)) {
    shiftEnd = shiftEnd.add(1, "day");
  }

  return {
    shiftStart: shiftStart.utc().toDate(),
    shiftEnd: shiftEnd.utc().toDate(),
  };
}

export function isLateCheckIn(checkInUtc: Date, shiftStart: Date, graceMinutes: number): boolean {
  const graceEnd = moment(shiftStart).add(graceMinutes, "minutes");
  return moment(checkInUtc).isAfter(graceEnd);
}

export function isEarlyCheckOut(checkOutUtc: Date, shiftEnd: Date, graceMinutes: number): boolean {
  const graceStart = moment(shiftEnd).subtract(graceMinutes, "minutes");
  return moment(checkOutUtc).isBefore(graceStart);
}

export function minutesAfterGrace(checkInUtc: Date, shiftStart: Date, graceMinutes: number): number {
  const graceEnd = moment(shiftStart).add(graceMinutes, "minutes");
  return Math.max(0, moment(checkInUtc).diff(graceEnd, "minutes"));
}

export function minutesBeforeGrace(checkOutUtc: Date, shiftEnd: Date, graceMinutes: number): number {
  const graceStart = moment(shiftEnd).subtract(graceMinutes, "minutes");
  return Math.max(0, moment(graceStart).diff(checkOutUtc, "minutes"));
}
