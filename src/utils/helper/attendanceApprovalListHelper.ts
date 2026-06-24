import moment from "moment-timezone";
import mongoose from "mongoose";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { AttendanceApprovalType } from "../enum";
import { resolveAttendanceZone } from "./attendanceDateHelper";

type ApprovalRow = {
  _id: mongoose.Types.ObjectId | string;
  guardId: mongoose.Types.ObjectId | string;
  schedulingId: mongoose.Types.ObjectId | string;
  type: number;
  actualTime: Date | string;
  createdAt?: Date | string;
};

function buildRepeatGroupKey(
  approval: Pick<ApprovalRow, "guardId" | "schedulingId" | "type" | "actualTime">,
  zone: string
) {
  const dayKey = moment.tz(approval.actualTime, zone).format("YYYY-MM-DD");
  return `${approval.guardId}|${approval.schedulingId}|${approval.type}|${dayKey}`;
}

export async function enrichApprovalRowsWithRepeatFlags<T extends ApprovalRow>(
  rows: T[],
  companyTimezone: string
): Promise<Array<T & { sameShiftRequestSequence: number; isRepeatCheckIn: boolean; isRepeatCheckOut: boolean }>> {
  if (!rows.length) return [];

  const zone = resolveAttendanceZone(companyTimezone);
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
    .select("_id guardId schedulingId type actualTime createdAt")
    .sort({ createdAt: 1 })
    .lean();

  const groupMap = new Map<string, typeof relatedApprovals>();
  for (const approval of relatedApprovals) {
    const key = buildRepeatGroupKey(approval, zone);
    const group = groupMap.get(key) ?? [];
    group.push(approval);
    groupMap.set(key, group);
  }

  return rows.map((row) => {
    const key = buildRepeatGroupKey(row, zone);
    const group = groupMap.get(key) ?? [];
    const index = group.findIndex((item) => String(item._id) === String(row._id));
    const sequence = index >= 0 ? index + 1 : 1;

    return {
      ...row,
      sameShiftRequestSequence: sequence,
      isRepeatCheckIn:
        row.type === AttendanceApprovalType.LATE_CHECK_IN && sequence > 1,
      isRepeatCheckOut:
        row.type === AttendanceApprovalType.EARLY_CHECK_OUT && sequence > 1,
    };
  });
}
