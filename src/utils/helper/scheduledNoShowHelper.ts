import moment from "moment-timezone";
import mongoose from "mongoose";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { DailyAttendanceStatus } from "../enum";
import { resolveAttendanceZone } from "./attendanceDateHelper";

function parseClockTime(value?: string | null): { hour: number; minute: number } | null {
  if (!value || !String(value).includes(":")) return null;
  const [hour, minute] = String(value).split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  return { hour, minute };
}

/**
 * A scheduled day with no check-in becomes absent only after the shift end.
 * When the end clock time is on or before the start, the shift ends the next day
 * (for example 22:00–06:00). With no end time, the calendar day must be over.
 */
export function scheduledNoShowShouldBeAbsent(input: {
  date: Date;
  zone: string;
  startTime?: string | null;
  endTime?: string | null;
  now?: Date;
}): boolean {
  const zone = resolveAttendanceZone(input.zone);
  const now = moment.tz(moment(input.now ?? new Date()).valueOf(), zone);
  const dayStart = moment.tz(moment(input.date).valueOf(), zone).startOf("day");

  const end = parseClockTime(input.endTime);
  if (!end) {
    return dayStart.isBefore(now, "day");
  }

  const start = parseClockTime(input.startTime);
  const shiftEnd = dayStart.clone().hour(end.hour).minute(end.minute).second(0).millisecond(0);
  const endsNextDay =
    !!start &&
    (end.hour < start.hour || (end.hour === start.hour && end.minute <= start.minute));
  if (endsNextDay) {
    shiftEnd.add(1, "day");
  }

  return now.isSameOrAfter(shiftEnd);
}

/**
 * Saves SCHEDULED days with no check-in as ABSENT only after the shift has ended.
 * Leave, holiday, manual entry, and approval decisions are left unchanged.
 * A later check-in still sets the day back to PRESENT.
 */
export async function markElapsedScheduledNoShowsAbsent(input: {
  companyId: mongoose.Types.ObjectId | string;
  zone: string;
  assigneeId?: mongoose.Types.ObjectId | string | null;
  from?: Date;
  to?: Date;
}): Promise<number> {
  const zone = resolveAttendanceZone(input.zone);
  const now = new Date();
  const dateFilter: { $gte?: Date; $lte: Date } = {
    $lte: input.to ?? moment.tz(zone).endOf("day").toDate(),
  };
  if (input.from) {
    dateFilter.$gte = input.from;
  }

  const filter: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(input.companyId)),
    status: DailyAttendanceStatus.SCHEDULED,
    isDeleted: 0,
    date: dateFilter,
    hasLeaveApplied: { $ne: true },
    hasManualEntryAction: { $ne: true },
    hasApprovalRejection: { $ne: true },
    leaveId: null,
    holidayId: null,
    dayFinalActionType: null,
    $or: [{ attendanceIds: { $exists: false } }, { attendanceIds: { $size: 0 } }],
  };

  if (input.assigneeId && mongoose.Types.ObjectId.isValid(String(input.assigneeId))) {
    filter.assigneeId = new mongoose.Types.ObjectId(String(input.assigneeId));
  }

  const rows = await DailyAttendance.find(filter).select("date scheduleId").lean();
  const scheduleIds = rows
    .map((row) => row.scheduleId)
    .filter((id): id is NonNullable<typeof id> => id != null);

  const schedules = scheduleIds.length
    ? await Scheduling.find({ _id: { $in: scheduleIds } })
        .select("shiftId")
        .lean()
    : [];
  const shiftIds = schedules
    .map((schedule) => schedule.shiftId)
    .filter((id): id is NonNullable<typeof id> => id != null);
  const shifts = shiftIds.length
    ? await Shifting.find({ _id: { $in: shiftIds } })
        .select("startTime endTime")
        .lean()
    : [];

  const shiftIdByScheduleId = new Map(
    schedules.map((schedule) => [String(schedule._id), schedule.shiftId ? String(schedule.shiftId) : ""])
  );
  const shiftById = new Map(shifts.map((shift) => [String(shift._id), shift]));

  const ids: mongoose.Types.ObjectId[] = [];
  for (const row of rows) {
    const shiftId = row.scheduleId ? shiftIdByScheduleId.get(String(row.scheduleId)) : "";
    const shift = shiftId ? shiftById.get(shiftId) : undefined;
    const absent = scheduledNoShowShouldBeAbsent({
      date: row.date,
      zone,
      startTime: shift?.startTime,
      endTime: shift?.endTime,
      now,
    });
    if (absent) {
      ids.push(row._id as mongoose.Types.ObjectId);
    }
  }

  if (!ids.length) return 0;

  const result = await DailyAttendance.updateMany(
    {
      _id: { $in: ids },
      status: DailyAttendanceStatus.SCHEDULED,
      isDeleted: 0,
    },
    {
      $set: {
        status: DailyAttendanceStatus.ABSENT,
        autoAttendanceStatus: DailyAttendanceStatus.ABSENT,
      },
    }
  );

  return result.modifiedCount ?? 0;
}
