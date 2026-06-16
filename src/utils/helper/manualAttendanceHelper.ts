import moment from "moment-timezone";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  UserType,
} from "../enum";
import {
  CompanyGraceSettings,
  ShiftWindow,
  getCheckInWindowViolation,
  getCompanyGraceSettings,
  getScheduledShiftWindow,
  isEarlyCheckOut,
  isLateCheckIn,
  minutesEarlyFromShiftEnd,
  minutesLateFromShiftStart,
} from "./attendanceGraceHelper";
import { syncApprovalDocumentStatuses, hydrateApprovalActorStatuses } from "./attendanceApprovalStatusHelper";
import { sendAttendanceApprovalRequestNotifications } from "./notificationHelper";

export type ManualAttendanceValidationResult =
  | { ok: true; shiftWindow: ShiftWindow; graceSettings: CompanyGraceSettings }
  | { ok: false; messageKey: string; statusCode: number };

export type ManualApprovalSyncResult = {
  checkInApprovalStatus: number | null;
  checkOutApprovalStatus: number | null;
  requiresApproval: boolean;
  approvalRequests: Array<{
    _id: mongoose.Types.ObjectId;
    type: AttendanceApprovalType;
    status: number;
    siteStatus: number;
    companyStatus: number;
    effectiveStatus: number;
    minutesDeviation: number;
    graceMinutes: number;
    isManualEntry: boolean;
  }>;
};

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

async function queueSingleManualApproval(params: {
  attendanceId: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  siteId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  actorId: mongoose.Types.ObjectId | string;
  approvalType: AttendanceApprovalType;
  scheduledTime: Date;
  actualTime: Date;
  graceMinutes: number;
  minutesDeviation: number;
}) {
  await AttendanceApproval.updateMany(
    {
      attendanceId: params.attendanceId,
      type: params.approvalType,
      isDeleted: 0,
    },
    { $set: { isDeleted: 1 } }
  );

  const approval = await AttendanceApproval.create({
    attendanceId: params.attendanceId,
    guardId: params.guardId,
    companyId: params.companyId,
    siteId: params.siteId,
    schedulingId: params.schedulingId,
    type: params.approvalType,
    status: AttendanceApprovalStatus.PENDING,
    siteStatus: AttendanceApprovalStatus.PENDING,
    companyStatus: AttendanceApprovalStatus.PENDING,
    isManualEntry: true,
    scheduledTime: params.scheduledTime,
    actualTime: params.actualTime,
    graceMinutes: params.graceMinutes,
    minutesDeviation: params.minutesDeviation,
  });

  syncApprovalDocumentStatuses(approval);
  await approval.save();

  await sendAttendanceApprovalRequestNotifications({
    guardId: params.guardId,
    siteId: params.siteId,
    companyId: params.companyId,
    senderId: params.actorId,
    attendanceId: params.attendanceId,
    schedulingId: params.schedulingId,
    approvalType: params.approvalType,
  });

  return approval;
}

/**
 * After site/company manual check-in/out, queue approval only for late check-in
 * or early check-out — same gate as guard check-in / check-out APIs.
 */
export async function syncManualAttendanceApprovalRequests(params: {
  attendanceId: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  siteId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  actorId: mongoose.Types.ObjectId | string;
  actorUserType: UserType;
  checkInTime: Date | null;
  checkOutTime?: Date | null;
  shiftWindow: ShiftWindow;
  graceSettings: CompanyGraceSettings;
  queueCheckIn?: boolean;
  queueCheckOut?: boolean;
}): Promise<ManualApprovalSyncResult> {
  const approvalRequests: ManualApprovalSyncResult["approvalRequests"] = [];
  let checkInApprovalStatus: number | null = null;
  let checkOutApprovalStatus: number | null = null;
  let requiresApproval = false;

  if (params.queueCheckIn && params.checkInTime) {
    const isLate = isLateCheckIn(
      params.checkInTime,
      params.shiftWindow.shiftStart,
      params.graceSettings.lateCheckInTime
    );

    if (isLate) {
      const approval = await queueSingleManualApproval({
        attendanceId: params.attendanceId,
        guardId: params.guardId,
        companyId: params.companyId,
        siteId: params.siteId,
        schedulingId: params.schedulingId,
        actorId: params.actorId,
        approvalType: AttendanceApprovalType.LATE_CHECK_IN,
        scheduledTime: params.shiftWindow.shiftStart,
        actualTime: params.checkInTime,
        graceMinutes: params.graceSettings.lateCheckInTime,
        minutesDeviation: minutesLateFromShiftStart(
          params.checkInTime,
          params.shiftWindow.shiftStart
        ),
      });

      checkInApprovalStatus = AttendanceApprovalStatus.PENDING;
      requiresApproval = true;

      const actorMeta = hydrateApprovalActorStatuses(approval);
      approvalRequests.push({
        _id: approval._id,
        type: approval.type,
        status: actorMeta.effectiveStatus,
        siteStatus: actorMeta.siteStatus,
        companyStatus: actorMeta.companyStatus,
        effectiveStatus: actorMeta.effectiveStatus,
        minutesDeviation: minutesLateFromShiftStart(
          params.checkInTime,
          params.shiftWindow.shiftStart
        ),
        graceMinutes: params.graceSettings.lateCheckInTime,
        isManualEntry: true,
      });
    }
  }

  if (params.queueCheckOut && params.checkOutTime) {
    const isEarly = isEarlyCheckOut(
      params.checkOutTime,
      params.shiftWindow.shiftEnd,
      params.graceSettings.earlyCheckOutTime
    );

    if (isEarly) {
      const approval = await queueSingleManualApproval({
        attendanceId: params.attendanceId,
        guardId: params.guardId,
        companyId: params.companyId,
        siteId: params.siteId,
        schedulingId: params.schedulingId,
        actorId: params.actorId,
        approvalType: AttendanceApprovalType.EARLY_CHECK_OUT,
        scheduledTime: params.shiftWindow.shiftEnd,
        actualTime: params.checkOutTime,
        graceMinutes: params.graceSettings.earlyCheckOutTime,
        minutesDeviation: minutesEarlyFromShiftEnd(
          params.checkOutTime,
          params.shiftWindow.shiftEnd
        ),
      });

      checkOutApprovalStatus = AttendanceApprovalStatus.PENDING;
      requiresApproval = true;

      const actorMeta = hydrateApprovalActorStatuses(approval);
      approvalRequests.push({
        _id: approval._id,
        type: approval.type,
        status: actorMeta.effectiveStatus,
        siteStatus: actorMeta.siteStatus,
        companyStatus: actorMeta.companyStatus,
        effectiveStatus: actorMeta.effectiveStatus,
        minutesDeviation: minutesEarlyFromShiftEnd(
          params.checkOutTime,
          params.shiftWindow.shiftEnd
        ),
        graceMinutes: params.graceSettings.earlyCheckOutTime,
        isManualEntry: true,
      });
    }
  }

  return {
    checkInApprovalStatus,
    checkOutApprovalStatus,
    requiresApproval,
    approvalRequests,
  };
}
