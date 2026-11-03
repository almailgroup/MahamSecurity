import mongoose from "mongoose";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { AttendanceRejectionActionType, DailyAttendanceStatus } from "../enum";
import { createDailyAttendanceIfNotExists } from "./dailyAttendanceHelper";

type RecordRejectionParams = {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
  schedulingId?: string | mongoose.Types.ObjectId | null;
  attendanceId?: string | mongoose.Types.ObjectId | null;
  rejectionActionType: AttendanceRejectionActionType;
  dailyAttendance?: mongoose.HydratedDocument<any> | null;
};

async function resolveDailyAttendanceForRejection(
  params: Omit<RecordRejectionParams, "rejectionActionType" | "dailyAttendance"> & {
    dailyAttendance?: mongoose.HydratedDocument<any> | null;
  }
) {
  if (params.dailyAttendance) {
    return params.dailyAttendance;
  }

  let dailyAttendance = await DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
  });

  if (!dailyAttendance) {
    dailyAttendance = await createDailyAttendanceIfNotExists({
      guardId: String(params.guardId),
      companyId: params.companyId,
      date: params.startOfDay,
      status: DailyAttendanceStatus.PRESENT,
      scheduleId: params.schedulingId ? String(params.schedulingId) : null,
      attendanceId: params.attendanceId ? String(params.attendanceId) : undefined,
    });
  }

  return dailyAttendance;
}

export async function findDailyAttendanceForDay(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
}) {
  return DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
  });
}

/**
 * When a prior rejection set the day-level decision, later approvals only update
 * the specific AttendanceApproval + Attendance session — not DailyAttendance.
 */
export async function isDailyAttendanceRejectionLocked(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
}): Promise<boolean> {
  const dailyAttendance = await findDailyAttendanceForDay(params);
  return dailyAttendance?.hasApprovalRejection === true;
}

export async function recordDailyAttendanceRejectionAction(params: RecordRejectionParams) {
  const dailyAttendance = await resolveDailyAttendanceForRejection(params);
  if (!dailyAttendance) {
    return null;
  }

  dailyAttendance.hasApprovalRejection = true;
  dailyAttendance.approvalRejectionActionType = params.rejectionActionType;
  await dailyAttendance.save();
  return dailyAttendance;
}

export async function clearDailyAttendanceRejectionAction(params: {
  guardId: string | mongoose.Types.ObjectId;
  companyId: string | mongoose.Types.ObjectId;
  startOfDay: Date;
  endOfDay: Date;
}) {
  const dailyAttendance = await DailyAttendance.findOne({
    assigneeId: params.guardId,
    companyId: params.companyId,
    date: { $gte: params.startOfDay, $lte: params.endOfDay },
    isDeleted: 0,
  });

  if (!dailyAttendance) {
    return null;
  }

  dailyAttendance.hasApprovalRejection = false;
  dailyAttendance.approvalRejectionActionType = null;
  await dailyAttendance.save();
  return dailyAttendance;
}
