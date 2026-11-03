import moment from "moment-timezone";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { resolveGraceConfig } from "../../services/graceConfigService";
import { AttendanceApprovalStatus, AttendanceApprovalType } from "../enum";
import {
  CompanyGraceSettings,
  ShiftWindow,
  getCheckInWindowViolation,
  getCompanyGraceSettings,
  getScheduledShiftWindow,
} from "./attendanceGraceHelper";

export type ManualAttendanceValidationResult =
  | { ok: true; shiftWindow: ShiftWindow; graceSettings: CompanyGraceSettings }
  | { ok: false; messageKey: string; statusCode: number };

export function parseManualDateTimeInZone(
  dateStr: string,
  timeStr: string,
  zone: string
): Date {
  const normalizedTime = String(timeStr || "")
    .trim()
    .match(/^(\d{1,2}):(\d{2})/);
  const hh = normalizedTime ? normalizedTime[1].padStart(2, "0") : "00";
  const mm = normalizedTime ? normalizedTime[2] : "00";
  // Always parse with an explicit calendar format so west-of-UTC zones do not
  // shift the day (date-only strings can be treated as UTC midnight).
  return moment
    .tz(`${dateStr} ${hh}:${mm}`, "YYYY-MM-DD HH:mm", zone)
    .seconds(0)
    .milliseconds(0)
    .toDate();
}

export function resolveManualCheckOutDateTime(
  checkInTime: Date,
  dateStr: string,
  checkOutTimeStr: string,
  zone: string
): Date {
  let checkOutDateTime = parseManualDateTimeInZone(dateStr, checkOutTimeStr, zone);
  if (checkOutDateTime <= checkInTime) {
    checkOutDateTime = moment(checkOutDateTime).add(1, "day").toDate();
  }
  return checkOutDateTime;
}

/** Latest allowed manual check-out = shift end + company auto-checkout minutes. */
export function getAllowedManualCheckOutEnd(
  shiftWindow: ShiftWindow,
  autoCheckoutAfterShiftMinutes: number
): Date {
  const minutes = Math.max(0, Number(autoCheckoutAfterShiftMinutes) || 0);
  return moment(shiftWindow.shiftEnd).add(minutes, "minutes").toDate();
}

export function validateManualCheckInAgainstShift(params: {
  checkInTime: Date;
  shiftWindow: ShiftWindow;
  graceSettings: CompanyGraceSettings;
}): { ok: false; messageKey: string } | { ok: true } {
  const violation = getCheckInWindowViolation(
    params.checkInTime,
    params.shiftWindow,
    params.graceSettings.earlyCheckInTime
  );

  if (violation === "before_early_allowance") {
    return { ok: false, messageKey: "attendance.Check_in_before_early_allowance" };
  }
  if (violation === "after_end") {
    return { ok: false, messageKey: "attendance.Check_in_after_shift_end" };
  }

  return { ok: true };
}

/**
 * Manual check-out may be after shift end up to the company auto-checkout
 * deadline (same window guards/site supervisors remain on duty before auto CO).
 */
export function validateManualCheckOutAgainstShift(params: {
  checkOutTime: Date;
  checkInTime: Date;
  shiftWindow: ShiftWindow;
  graceSettings: CompanyGraceSettings;
}): { ok: false; messageKey: string } | { ok: true } {
  if (params.checkOutTime <= params.checkInTime) {
    return { ok: false, messageKey: "attendance.Check_out_must_be_after_check_in" };
  }

  const allowedEnd = getAllowedManualCheckOutEnd(
    params.shiftWindow,
    params.graceSettings.autoCheckoutAfterShiftMinutes
  );

  if (moment(params.checkOutTime).isAfter(moment(allowedEnd))) {
    return { ok: false, messageKey: "attendance.Check_out_after_auto_checkout" };
  }

  return { ok: true };
}

/** Validate both manual session times against company early CI + auto CO windows. */
export function validateManualSessionTimes(params: {
  checkInTime: Date;
  checkOutTime: Date;
  shiftWindow: ShiftWindow;
  graceSettings: CompanyGraceSettings;
}): { ok: false; messageKey: string } | { ok: true } {
  const checkInValidation = validateManualCheckInAgainstShift({
    checkInTime: params.checkInTime,
    shiftWindow: params.shiftWindow,
    graceSettings: params.graceSettings,
  });
  if (checkInValidation.ok === false) return checkInValidation;

  return validateManualCheckOutAgainstShift({
    checkOutTime: params.checkOutTime,
    checkInTime: params.checkInTime,
    shiftWindow: params.shiftWindow,
    graceSettings: params.graceSettings,
  });
}

export async function loadManualShiftContext(params: {
  shiftId: mongoose.Types.ObjectId | string | null | undefined;
  companyId: string | mongoose.Types.ObjectId;
  companyTz: string;
  referenceMoment: moment.Moment;
}): Promise<ManualAttendanceValidationResult> {
  const shiftWindow = await getScheduledShiftWindow(
    params.shiftId,
    params.companyTz,
    params.referenceMoment
  );

  if (!shiftWindow) {
    return {
      ok: false,
      messageKey: "attendance.Shift_times_not_configured",
      statusCode: StatusCodes.BAD_REQUEST,
    };
  }

  const graceSettings = await getCompanyGraceSettings(params.companyId);
  return { ok: true, shiftWindow, graceSettings };
}

/** Store the live grace rule on a manual entry. Late check-in and early check-out do not need approval. */
export async function recordManualAttendanceGrace(params: {
  attendance: mongoose.Document & {
    _id: mongoose.Types.ObjectId;
    gracePolicySnapshot?: unknown;
    checkInApprovalStatus?: number | null;
    checkOutApprovalStatus?: number | null;
    save: () => Promise<unknown>;
  };
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  schedulingId: string | mongoose.Types.ObjectId;
  siteId?: unknown;
  shiftWindow: ShiftWindow;
  checkIn: Date;
  checkOut: Date;
}): Promise<void> {
  const siteId = params.siteId ? String(params.siteId) : null;
  const grace = await resolveGraceConfig({
    companyId: String(params.companyId),
    guardId: String(params.guardId),
    siteManagmentId: siteId,
    skipCache: true,
  });

  params.attendance.gracePolicySnapshot = {
    lateCheckInTime: grace.lateCheckInTime,
    earlyCheckOutTime: grace.earlyCheckOutTime,
    sourceType: grace.sourceType,
    sourceId: grace.sourceId && mongoose.Types.ObjectId.isValid(grace.sourceId)
      ? new mongoose.Types.ObjectId(grace.sourceId)
      : null,
    policyVersion: grace.policyVersion,
    resolvedAt: grace.resolvedAt,
  };
  params.attendance.checkInApprovalStatus = null;
  params.attendance.checkOutApprovalStatus = null;
  await params.attendance.save();

  await AttendanceApproval.updateMany(
    {
      attendanceId: params.attendance._id,
      type: { $in: [AttendanceApprovalType.LATE_CHECK_IN, AttendanceApprovalType.EARLY_CHECK_OUT] },
      isDeleted: 0,
      companyStatus: AttendanceApprovalStatus.PENDING,
    },
    { $set: { isDeleted: 1 } }
  );
}
