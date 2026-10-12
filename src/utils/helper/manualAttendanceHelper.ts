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
  const [hours, minutes] = timeStr.split(":").map(Number);
  return moment
    .tz(dateStr, zone)
    .set({ hour: hours, minute: minutes, second: 0, millisecond: 0 })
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
