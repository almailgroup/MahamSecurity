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
import { complain as Complain } from "../models/complainModel";
import { SupportTicket } from "../models/supportTicketModel";
import { User } from "../models/userModel";
import { Penalty } from "../models/penaltyModel";
import { SelfieReminderRequest } from "../models/selfieReminderRequestModel";
import {
  AttendanceApprovalStatus,
  ComplainReviewStatus,
  ComplainStatus,
  ComplainType,
  DailyAttendanceStatus,
  LeaveApprovalStatus,
  LeaveStatus,
  ManualEntryRequestStatus,
  PenaltyStatus,
  ProfileUpdateStatus,
  SelfieReminderActionStatus,
  SelfieReminderStatus,
  SupportTicketAssignType,
  SupportTicketReviewStatus,
  SupportTicketStatus,
  UserType,
} from "../utils/enum";
import { POST_APPROVAL_COMPLAIN_REVIEW_STATUSES } from "../utils/helper/complainHelper";
import {
  buildSupervisorTicketAccessFilter,
  checkIfRoleIsCeo,
  POST_APPROVAL_REVIEW_STATUSES,
} from "../utils/helper/supportTicketHelper";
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
  pendingEmployeeComplaints: number;
  pendingSiteComplaints: number;
  pendingEmployeeSupportTickets: number;
  pendingSiteSupportTickets: number;
  pendingPenalties: number;
  pendingMissedSelfieActions: number;
};

const countPendingMissedSelfieActions = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<number> => {
  const match: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(companyId)),
    isDeleted: 0,
    status: SelfieReminderStatus.MISSED,
    actionStatus: SelfieReminderActionStatus.PENDING,
  };

  if (userType === UserType.SITES) {
    match.siteId = new mongoose.Types.ObjectId(String(userId));
  }

  return SelfieReminderRequest.countDocuments(match);
};

const countPendingPenalties = async (
  companyId: unknown,
  userType: number,
  _userId: unknown
): Promise<number> => {
  // Sites issue penalties; only company/supervisor need a pending review count.
  if (userType === UserType.SITES) return 0;

  return Penalty.countDocuments({
    status: PenaltyStatus.PENDING,
    companyId: new mongoose.Types.ObjectId(String(companyId)),
  });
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

const countPendingComplaints = async (
  companyId: unknown,
  userType: number,
  userId: unknown,
  roleId?: unknown
): Promise<{ employee: number; site: number }> => {
  const empty = { employee: 0, site: 0 };
  const baseMatch: Record<string, unknown> = {
    isDeleted: 0,
  };

  const countByComplainType = async (complainType: ComplainType, extraMatch: Record<string, unknown>) => {
    const finalQuery = {
      ...baseMatch,
      complainType,
      ...extraMatch,
    };
    
    const count = await Complain.countDocuments(finalQuery);
    return count;
  };

  if (userType === UserType.SITES) {
    const assignedMatch = {
      assignToSiteId: new mongoose.Types.ObjectId(String(userId)),
      assignType: UserType.SITES,
      reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
      status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
    };
    const [employee, site] = await Promise.all([
      countByComplainType(ComplainType.GUARD, assignedMatch),
      countByComplainType(ComplainType.SITE, assignedMatch),
    ]);
    return { employee, site };
  }

  if (userType === UserType.COMPANY) {
    const companyMatch = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      reviewStatus: ComplainReviewStatus.PENDING_REVIEW,
      status: { $ne: ComplainStatus.CLOSED },
    };
    const [employee, site] = await Promise.all([
      countByComplainType(ComplainType.GUARD, companyMatch),
      countByComplainType(ComplainType.SITE, companyMatch),
    ]);
    return { employee, site };
  }

  if (userType === UserType.SUPERVISOR) {
    let effectiveRoleId = roleId
      ? new mongoose.Types.ObjectId(String(roleId))
      : null;
    if (!effectiveRoleId) {
      const supervisor = await User.findById(userId).select("roleId").lean();
      effectiveRoleId = supervisor?.roleId
        ? new mongoose.Types.ObjectId(String(supervisor.roleId))
        : null;
    }
    if (!effectiveRoleId) return empty;

    const supervisorMatch = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
      $or: [
        {
          assignType: UserType.SUPERVISOR,
          assignToRoleId: effectiveRoleId,
          reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
          $or: [{ assignToUserIds: { $size: 0 } }, { assignToUserIds: { $exists: false } }],
        },
        {
          assignToUserIds: new mongoose.Types.ObjectId(String(userId)),
          reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
        },
      ],
    };
    const [employee, site] = await Promise.all([
      countByComplainType(ComplainType.GUARD, supervisorMatch),
      countByComplainType(ComplainType.SITE, supervisorMatch),
    ]);
    return { employee, site };
  }

  return empty;
};

const countPendingSupportTickets = async (
  companyId: unknown,
  userType: number,
  userId: unknown,
  roleId?: unknown
): Promise<{ employee: number; site: number }> => {
  const empty = { employee: 0, site: 0 };
  const openTicketMatch: Record<string, unknown> = {
    isDeleted: 0,
    status: { $ne: SupportTicketStatus.CLOSE },
  };

  const countByTicketUserType = (
    ticketUserType: number,
    extraMatch: Record<string, unknown>
  ) =>
    SupportTicket.countDocuments({
      ...openTicketMatch,
      userType: ticketUserType,
      ...extraMatch,
    });

  if (userType === UserType.SITES) {
    const assignedMatch = {
      assignToSiteId: new mongoose.Types.ObjectId(String(userId)),
      assignType: SupportTicketAssignType.SITE,
      reviewStatus: { $in: POST_APPROVAL_REVIEW_STATUSES },
    };
    const [employee, site] = await Promise.all([
      countByTicketUserType(UserType.GUARD, assignedMatch),
      countByTicketUserType(UserType.SITES, assignedMatch),
    ]);
    return { employee, site };
  }

  if (userType === UserType.COMPANY) {
    const companyUsers = await User.find({
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    const companyUserIds = companyUsers.map((user) => user._id);
    const companyMatch = {
      userId: {
        $in: [...companyUserIds, new mongoose.Types.ObjectId(String(companyId))],
      },
      reviewStatus: SupportTicketReviewStatus.PENDING_REVIEW,
    };
    const [employee, site] = await Promise.all([
      countByTicketUserType(UserType.GUARD, companyMatch),
      countByTicketUserType(UserType.SITES, companyMatch),
    ]);
    return { employee, site };
  }

  if (userType === UserType.SUPERVISOR) {
    let effectiveRoleId = roleId
      ? new mongoose.Types.ObjectId(String(roleId))
      : null;
    if (!effectiveRoleId) {
      const supervisor = await User.findById(userId).select("roleId").lean();
      effectiveRoleId = supervisor?.roleId
        ? new mongoose.Types.ObjectId(String(supervisor.roleId))
        : null;
    }
    if (!effectiveRoleId) return empty;

    const isCeo = await checkIfRoleIsCeo(effectiveRoleId);
    const accessFilter = buildSupervisorTicketAccessFilter(
      effectiveRoleId,
      new mongoose.Types.ObjectId(String(userId)),
      isCeo
    );
    const [employee, site] = await Promise.all([
      countByTicketUserType(UserType.GUARD, accessFilter),
      countByTicketUserType(UserType.SITES, accessFilter),
    ]);
    return { employee, site };
  }

  return empty;
};

export const buildDashboardAttendanceSummary = async (
  req: Request
): Promise<DashboardAttendanceCounts> => {
  const { userType, _id, roleId } = req.user;
  const companyId = await getCompanyId(req);
  const [
    pendingApprovals,
    pendingLeaveRequests,
    pendingManualEntries,
    pendingProfileRequests,
    pendingComplaintCounts,
    pendingSupportTicketCounts,
    pendingPenalties,
    pendingMissedSelfieActions,
  ] = await Promise.all([
    countPendingAttendanceApprovals(companyId, userType, _id),
    countPendingLeaveRequests(companyId, userType, _id),
    countPendingManualEntries(companyId, userType, _id),
    countPendingProfileRequests(companyId, userType, _id),
    countPendingComplaints(companyId, userType, _id, roleId),
    countPendingSupportTickets(companyId, userType, _id, roleId),
    countPendingPenalties(companyId, userType, _id),
    countPendingMissedSelfieActions(companyId, userType, _id),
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
    pendingEmployeeComplaints: pendingComplaintCounts.employee,
    pendingSiteComplaints: pendingComplaintCounts.site,
    pendingEmployeeSupportTickets: pendingSupportTicketCounts.employee,
    pendingSiteSupportTickets: pendingSupportTicketCounts.site,
    pendingPenalties,
    pendingMissedSelfieActions,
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
    pendingEmployeeComplaints: pendingComplaintCounts.employee,
    pendingSiteComplaints: pendingComplaintCounts.site,
    pendingEmployeeSupportTickets: pendingSupportTicketCounts.employee,
    pendingSiteSupportTickets: pendingSupportTicketCounts.site,
    pendingPenalties,
    pendingMissedSelfieActions,
  };
};
