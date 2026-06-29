import moment from "moment-timezone";
import mongoose from "mongoose";
import { Request } from "express";
import { Attendance } from "../models/attendanceModel";
import { AttendanceApproval } from "../models/attendanceApprovalModel";
import { DailyAttendance } from "../models/dailyAttendanceModel";
import { Leave } from "../models/leaveModel";
import { Scheduling } from "../models/schedulingModel";
import { Shifting } from "../models/shiftingModel";
import { ManualEntryRequest } from "../models/manualEntryRequestModel";
import { ProfileUpdateRequest } from "../models/profileUpdateRequestModel";
import { User } from "../models/userModel";
import {
  AttendanceApprovalStatus,
  DailyAttendanceStatus,
  LeaveApprovalStatus,
  LeaveStatus,
  ManualEntryRequestStatus,
  ProfileUpdateStatus,
  UserType,
} from "../utils/enum";
import { buildApprovalStatusAggregationStages } from "../utils/helper/attendanceApprovalStatusHelper";
import { resolveAttendanceZone } from "../utils/helper/attendanceDateHelper";
import { isLateCheckInAfterShiftStart } from "../utils/helper/attendanceGraceHelper";
import { getCompanyAttendanceTimezone, getCompanyId } from "../utils/helper/userHelper";

export type DashboardAttendanceCounts = {
  onTime: number;
  notIn: number;
  late: number;
  onLeave: number;
  onDuty: number;
  pendingApprovals: number;
  pendingLeaveRequests: number;
  pendingManualEntries: number;
  pendingProfileRequests: number;
};

const countPendingAttendanceApprovals = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<number> => {
  const match: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(companyId)),
    isDeleted: 0,
  };
  if (userType === UserType.SITES) {
    match.siteId = new mongoose.Types.ObjectId(String(userId));
  }

  const filterBy = userType === UserType.SITES ? "site" : "company";
  const extraFilters =
    userType === UserType.SITES
      ? { companyStatus: AttendanceApprovalStatus.PENDING }
      : undefined;
  const result = await AttendanceApproval.aggregate([
    { $match: match },
    ...buildApprovalStatusAggregationStages(
      AttendanceApprovalStatus.PENDING,
      filterBy,
      extraFilters
    ),
    { $count: "count" },
  ]);
  return result[0]?.count ?? 0;
};

const pendingLeaveMatch = (filterBy: "site" | "company") => {
  const pendingStatusMatch = {
    $or: [
      { companyStatus: LeaveApprovalStatus.PENDING },
      {
        companyStatus: { $exists: false },
        status: LeaveStatus.PENDING,
      },
    ],
  };

  if (filterBy === "company") {
    return pendingStatusMatch;
  }

  return {
    $and: [
      {
        $or: [
          { siteStatus: LeaveApprovalStatus.PENDING },
          {
            siteStatus: { $exists: false },
            status: LeaveStatus.PENDING,
          },
        ],
      },
      pendingStatusMatch,
    ],
  };
};

const countPendingLeaveRequests = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<number> => {
  const baseMatch: Record<string, unknown> = {
    isDeleted: 0,
    isCancelled: { $ne: true },
  };

  if (userType === UserType.SITES) {
    const schedules = await Scheduling.find({
      siteId: userId,
      companyId,
      isDeleted: 0,
      isCancel: 1,
    })
      .select("guardId")
      .lean();
    const guardIds = [
      ...new Set(
        schedules
          .map((schedule) => schedule.guardId?.toString())
          .filter((id): id is string => Boolean(id))
      ),
    ];
    if (guardIds.length === 0) return 0;

    return Leave.countDocuments({
      ...baseMatch,
      userId: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
      ...pendingLeaveMatch("site"),
    });
  }

  const guards = await User.find({
    companyId,
    userType: UserType.GUARD,
    isDeleted: 0,
  })
    .select("_id")
    .lean();
  const guardIds = guards.map((guard) => guard._id);
  if (guardIds.length === 0) return 0;

  return Leave.countDocuments({
    ...baseMatch,
    userId: { $in: guardIds },
    ...pendingLeaveMatch("company"),
  });
};

const countPendingManualEntries = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<number> => {
  const match: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(companyId)),
    isDeleted: 0,
    status: ManualEntryRequestStatus.PENDING,
  };
  if (userType === UserType.SITES) {
    match.siteId = new mongoose.Types.ObjectId(String(userId));
  }
  return ManualEntryRequest.countDocuments(match);
};

const countPendingProfileRequests = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<number> => {
  const match: Record<string, unknown> = {};

  if (userType === UserType.SITES) {
    match.siteId = new mongoose.Types.ObjectId(String(userId));
    match.siteStatus = ProfileUpdateStatus.PENDING;
  } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
    match.companyId = new mongoose.Types.ObjectId(String(companyId));
    match.companyStatus = ProfileUpdateStatus.PENDING;
    match.siteStatus = { $in: [ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED] };
  } else {
    return 0;
  }

  return ProfileUpdateRequest.countDocuments(match);
};

export const buildDashboardAttendanceSummary = async (
  req: Request
): Promise<DashboardAttendanceCounts> => {
  const { userType, _id } = req.user;
  const companyId = await getCompanyId(req);
  const [pendingApprovals, pendingLeaveRequests, pendingManualEntries, pendingProfileRequests] =
    await Promise.all([
      countPendingAttendanceApprovals(companyId, userType, _id),
      countPendingLeaveRequests(companyId, userType, _id),
      countPendingManualEntries(companyId, userType, _id),
      countPendingProfileRequests(companyId, userType, _id),
    ]);

  const empty: DashboardAttendanceCounts = {
    onTime: 0,
    notIn: 0,
    late: 0,
    onLeave: 0,
    onDuty: 0,
    pendingApprovals,
    pendingLeaveRequests,
    pendingManualEntries,
    pendingProfileRequests,
  };

  const tz = await getCompanyAttendanceTimezone(String(companyId));
  const zone = resolveAttendanceZone(tz);
  const nowUtc = moment.utc();
  const nowInZone = moment.tz(nowUtc.valueOf(), zone);
  const startOfDay = nowInZone.clone().startOf("day").toDate();
  const endOfDay = nowInZone.clone().endOf("day").toDate();

  const schedulingQuery: Record<string, unknown> = {
    companyId,
    isDeleted: 0,
    isCancel: 1,
    fromDate: { $lte: endOfDay },
    toDate: { $gte: startOfDay },
  };
  if (userType === UserType.SITES) schedulingQuery.siteId = _id;

  const schedules = await Scheduling.find(schedulingQuery).select("guardId shiftId").lean();

  const guardShiftMap: Record<string, string> = {};
  for (const s of schedules) {
    const gid = s.guardId?.toString();
    const sid = s.shiftId ? String(s.shiftId) : undefined;
    if (gid && sid && !guardShiftMap[gid]) guardShiftMap[gid] = sid;
  }
  const scheduledGuardIds = Object.keys(guardShiftMap);

  const shiftIds = [...new Set(Object.values(guardShiftMap))];
  const shifts = await Shifting.find({ _id: { $in: shiftIds } }).select("_id startTime").lean();
  const shiftStartMap: Record<string, string> = {};
  shifts.forEach((sh) => {
    shiftStartMap[sh._id.toString()] = sh.startTime;
  });

  const dailyAttendanceQuery: Record<string, unknown> = {
    companyId,
    date: { $gte: startOfDay, $lte: endOfDay },
    isActive: 1,
    isDeleted: 0,
  };
  if (userType === UserType.SITES) {
    dailyAttendanceQuery.guardId = {
      $in: scheduledGuardIds.map((id) => new mongoose.Types.ObjectId(id)),
    };
  }
  const dailyRecords = await DailyAttendance.find(dailyAttendanceQuery).select("guardId status").lean();

  const dailyStatusMap: Record<string, number> = {};
  dailyRecords.forEach((d) => {
    dailyStatusMap[d.guardId.toString()] = d.status;
  });

  const dailyGuardIds = Object.keys(dailyStatusMap);
  const allCandidateGuardIds = [...new Set([...scheduledGuardIds, ...dailyGuardIds])];

  const existingGuards = await User.find({
    _id: { $in: allCandidateGuardIds.map((id) => new mongoose.Types.ObjectId(id)) },
    userType: UserType.GUARD,
    isDeleted: 0,
  })
    .select("_id")
    .lean();
  const guardIds = existingGuards.map((g) => g._id.toString());

  if (guardIds.length === 0) {
    return empty;
  }

  Object.keys(dailyStatusMap).forEach((gid) => {
    if (!guardIds.includes(gid)) delete dailyStatusMap[gid];
  });

  for (const gid of guardIds) {
    if (dailyStatusMap[gid] === undefined) {
      dailyStatusMap[gid] = DailyAttendanceStatus.SCHEDULED;
    }
  }

  const allWeekoffOrHoliday = guardIds.every(
    (gid) =>
      dailyStatusMap[gid] === DailyAttendanceStatus.CMP_NOT_AVAILABLE ||
      dailyStatusMap[gid] === DailyAttendanceStatus.HOLIDAY
  );
  if (allWeekoffOrHoliday) {
    return empty;
  }

  const todayAttendances = await Attendance.find({
    userId: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
    checkIn: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  })
    .select("userId checkIn")
    .lean();

  const guardCheckInMap: Record<string, Date> = {};
  todayAttendances.forEach((a) => {
    const gid = a.userId.toString();
    if (!guardCheckInMap[gid] || a.checkIn < guardCheckInMap[gid]) {
      guardCheckInMap[gid] = a.checkIn;
    }
  });

  const openSessionRows = await Attendance.find({
    userId: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
    checkIn: { $gte: startOfDay, $lte: endOfDay },
    checkOut: null,
    isDeleted: 0,
  })
    .select("userId checkIn")
    .lean();
  const onDuty = new Set(openSessionRows.map((row) => row.userId.toString())).size;

  const leaveRows = await Leave.aggregate([
    {
      $match: {
        userId: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
        status: LeaveStatus.APPROVED,
        isDeleted: 0,
      },
    },
    { $unwind: "$leaveDate" },
    {
      $match: {
        "leaveDate.date": { $gte: startOfDay, $lte: endOfDay },
      },
    },
    { $group: { _id: "$userId" } },
  ]);
  const onLeaveGuardIdSet = new Set(leaveRows.map((row) => row._id.toString()));

  let onTime = 0;
  let late = 0;
  let notIn = 0;

  const recordCheckInTiming = (guardId: string) => {
    const checkIn = guardCheckInMap[guardId];
    if (!checkIn) return false;

    const startTimeStr = shiftStartMap[guardShiftMap[guardId]];
    if (startTimeStr) {
      const [hh, mm] = startTimeStr.split(":").map(Number);
      const shiftStartUtc = nowInZone
        .clone()
        .startOf("day")
        .set({ hour: hh, minute: mm, second: 0, millisecond: 0 })
        .toDate();
      if (isLateCheckInAfterShiftStart(checkIn, shiftStartUtc)) {
        late++;
      } else {
        onTime++;
      }
    } else {
      onTime++;
    }
    return true;
  };

  for (const guardId of guardIds) {
    const status = dailyStatusMap[guardId];

    if (
      status === DailyAttendanceStatus.CMP_NOT_AVAILABLE ||
      status === DailyAttendanceStatus.HOLIDAY
    ) {
      continue;
    }

    if (status === DailyAttendanceStatus.LEAVE || onLeaveGuardIdSet.has(guardId)) {
      continue;
    }

    if (status === DailyAttendanceStatus.ABSENT) {
      if (recordCheckInTiming(guardId)) {
        continue;
      }
      notIn++;
      continue;
    }

    if (status === DailyAttendanceStatus.SCHEDULED) {
      if (recordCheckInTiming(guardId)) {
        continue;
      }
      const scheduleShiftId = guardShiftMap[guardId];
      const startTimeStr = scheduleShiftId ? shiftStartMap[scheduleShiftId] : undefined;
      if (startTimeStr) {
        const [hh, mm] = startTimeStr.split(":").map(Number);
        const shiftStartUtc = nowInZone
          .clone()
          .startOf("day")
          .set({ hour: hh, minute: mm, second: 0, millisecond: 0 })
          .toDate();
        if (nowUtc.toDate() >= shiftStartUtc) {
          notIn++;
        }
      } else {
        notIn++;
      }
      continue;
    }

    if (status === DailyAttendanceStatus.PRESENT) {
      if (recordCheckInTiming(guardId)) {
        continue;
      }
      onTime++;
    }
  }

  return {
    onTime,
    notIn,
    late,
    onLeave: leaveRows.length,
    onDuty,
    pendingApprovals,
    pendingLeaveRequests,
    pendingManualEntries,
    pendingProfileRequests,
  };
};
