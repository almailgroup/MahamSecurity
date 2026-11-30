import moment from "moment-timezone";
import mongoose from "mongoose";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApprovalType } from "../enum";
import {
  isCheckInApprovalType,
  isCheckOutApprovalType,
} from "./attendanceApprovalTypeHelper";
import { resolveApprovalScheduleDayContext } from "./attendanceGraceHelper";

type ApprovalRow = {
  _id: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  attendanceId?: mongoose.Types.ObjectId | string | null;
  companyId?: mongoose.Types.ObjectId | string;
  type: number;
  actualTime: Date | string;
  scheduledTime?: Date | string;
  createdAt?: Date | string;
};

const scheduleDayKeyCache = new Map<string, string>();

async function resolveScheduleDayKey(
  approval: Pick<ApprovalRow, "schedulingId" | "companyId" | "actualTime" | "attendanceId" | "type">,
  companyId: string | mongoose.Types.ObjectId,
  companyTz: string,
  checkInByAttendanceId: Map<string, Date>
): Promise<string> {
  const referenceInstant = resolveApprovalReferenceInstant(
    approval as ApprovalRow,
    checkInByAttendanceId
  );
  const cacheKey = `${approval.schedulingId}|${moment(referenceInstant).valueOf()}`;
  const cached = scheduleDayKeyCache.get(cacheKey);
  if (cached) return cached;

  const context = await resolveApprovalScheduleDayContext({
    schedulingId: approval.schedulingId,
    companyId: approval.companyId ?? companyId,
    companyTz,
    referenceInstant,
  });

  const dayKey = moment.tz(context.startOfDay, context.zone).format("YYYY-MM-DD");
  scheduleDayKeyCache.set(cacheKey, dayKey);
  return dayKey;
}

async function buildRepeatGroupKey(
  approval: Pick<ApprovalRow, "guardId" | "schedulingId" | "type" | "actualTime" | "companyId" | "attendanceId">,
  companyId: string | mongoose.Types.ObjectId,
  companyTz: string,
  checkInByAttendanceId: Map<string, Date>
) {
  const dayKey = await resolveScheduleDayKey(approval, companyId, companyTz, checkInByAttendanceId);
  return `${approval.guardId}|${approval.schedulingId}|${approval.type}|${dayKey}`;
}

export async function enrichApprovalRowsWithRepeatFlags<T extends ApprovalRow>(
  rows: T[],
  companyTimezone: string,
  companyId: string | mongoose.Types.ObjectId
): Promise<Array<T & { sameShiftRequestSequence: number; isRepeatCheckIn: boolean; isRepeatCheckOut: boolean }>> {
  if (!rows.length) return [];

  scheduleDayKeyCache.clear();
  const checkInByAttendanceId = await loadCheckInByAttendanceId(rows);
  const guardIds = [...new Set(rows.map((row) => String(row.guardId)))];
  const schedulingIds = [...new Set(rows.map((row) => String(row.schedulingId)))];

  const relatedApprovals = await AttendanceApproval.find({
    guardId: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
    schedulingId: { $in: schedulingIds.map((id) => new mongoose.Types.ObjectId(id)) },
    type: {
      $in: [AttendanceApprovalType.LATE_CHECK_IN, AttendanceApprovalType.EARLY_CHECK_OUT],
    },
    isDeleted: 0,
  })
    .select("_id guardId schedulingId companyId type actualTime attendanceId createdAt")
    .sort({ createdAt: 1 })
    .lean();

  const relatedCheckIns = await loadCheckInByAttendanceId(relatedApprovals);
  for (const [key, value] of relatedCheckIns) {
    if (!checkInByAttendanceId.has(key)) {
      checkInByAttendanceId.set(key, value);
    }
  }

  const groupMap = new Map<string, typeof relatedApprovals>();
  for (const approval of relatedApprovals) {
    const key = await buildRepeatGroupKey(approval, companyId, companyTimezone, checkInByAttendanceId);
    const group = groupMap.get(key) ?? [];
    group.push(approval);
    groupMap.set(key, group);
  }

  const enriched: Array<
    T & { sameShiftRequestSequence: number; isRepeatCheckIn: boolean; isRepeatCheckOut: boolean }
  > = [];

  for (const row of rows) {
    const key = await buildRepeatGroupKey(row, companyId, companyTimezone, checkInByAttendanceId);
    const group = groupMap.get(key) ?? [];
    const index = group.findIndex((item) => String(item._id) === String(row._id));
    const sequence = index >= 0 ? index + 1 : 1;

    enriched.push({
      ...row,
      sameShiftRequestSequence: sequence,
      isRepeatCheckIn:
        row.type === AttendanceApprovalType.LATE_CHECK_IN && sequence > 1,
      isRepeatCheckOut:
        row.type === AttendanceApprovalType.EARLY_CHECK_OUT && sequence > 1,
    });
  }

  return enriched;
}

async function loadCheckInByAttendanceId(
  rows: Pick<ApprovalRow, "attendanceId" | "type">[]
): Promise<Map<string, Date>> {
  const attendanceIds = [
    ...new Set(
      rows
        .filter((row) => row.attendanceId && isCheckOutApprovalType(row.type))
        .map((row) => String(row.attendanceId))
    ),
  ];

  if (!attendanceIds.length) {
    return new Map();
  }

  const attendances = await Attendance.find({
    _id: { $in: attendanceIds.map((id) => new mongoose.Types.ObjectId(id)) },
    isDeleted: 0,
  })
    .select("_id checkIn")
    .lean();

  const checkInByAttendanceId = new Map<string, Date>();
  for (const attendance of attendances) {
    checkInByAttendanceId.set(String(attendance._id), attendance.checkIn);
  }
  return checkInByAttendanceId;
}

function resolveApprovalReferenceInstant(
  row: ApprovalRow,
  checkInByAttendanceId: Map<string, Date>
): Date {
  if (isCheckOutApprovalType(row.type) && row.attendanceId) {
    return checkInByAttendanceId.get(String(row.attendanceId)) ?? new Date(row.actualTime);
  }
  return new Date(row.actualTime);
}

/** Correct scheduledTime for overnight shifts (stored values may use calendar day). */
export async function enrichApprovalRowsWithScheduleTimes<T extends ApprovalRow>(
  rows: T[],
  companyTimezone: string,
  companyId: string | mongoose.Types.ObjectId
): Promise<T[]> {
  if (!rows.length) return rows;

  scheduleDayKeyCache.clear();
  const checkInByAttendanceId = await loadCheckInByAttendanceId(rows);
  const enriched: T[] = [];

  for (const row of rows) {
    const referenceInstant = resolveApprovalReferenceInstant(row, checkInByAttendanceId);
    const context = await resolveApprovalScheduleDayContext({
      schedulingId: row.schedulingId,
      companyId: row.companyId ?? companyId,
      companyTz: companyTimezone,
      referenceInstant,
    });

    if (!context.shiftWindow) {
      enriched.push(row);
      continue;
    }

    const scheduledTime = isCheckInApprovalType(row.type)
      ? context.shiftWindow.shiftStart
      : context.shiftWindow.shiftEnd;

    enriched.push({
      ...row,
      scheduledTime,
    });
  }

  return enriched;
}
