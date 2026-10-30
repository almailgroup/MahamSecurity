import moment from "moment-timezone";
import mongoose from "mongoose";
import { Request } from "express";
import { Attendance } from "../models/attendanceModel";
import {
  AttendanceApproval
} from "../models/attendanceApprovalModel";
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
import { AccountDeleteRequest } from "../models/accountDeleteRequestModel";
import { IncidentReport } from "../models/incidentReportModel";
import { ScheduledTask } from "../models/scheduledTaskModel";
import {
  attachDeadlineAtToScheduledTasks,
  isPastDeadline,
} from "../utils/helper/taskDeadlineHelper";
import {
  AccountDeleteRequestStatus,
  AttendanceApprovalStatus,
  AttendanceRejectionActionType,
  ComplainAssignType,
  ComplainReviewStatus,
  ComplainStatus,
  ComplainType,
  DailyAttendanceStatus,
  IncidentActionStatus,
  LeaveApprovalStatus,
  LeaveStatus,
  ManualEntryActionType,
  ManualEntryRequestStatus,
  PenaltyStatus,
  ProfileUpdateStatus,
  SelfieReminderActionStatus,
  SelfieReminderStatus,
  SupportTicketAssignType,
  SupportTicketReviewStatus,
  SupportTicketStatus,
  TaskApprovedStatus,
  TaskStatus,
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
import { isLateCheckIn } from "../utils/helper/attendanceGraceHelper";
import { DEFAULT_LATE_CHECK_IN_MINUTES } from "../utils/constants/graceConfigConstants";
import { getCompanyAttendanceTimezone, getCompanyId } from "../utils/helper/userHelper";
import { getSiteSupervisorAssignedSiteIds, getSiteSupervisorUserIdsForSite } from "../utils/helper/siteSupervisorHelper";
import { getLeaveSubjectUserIdsAssignedToSites } from "../utils/helper/leaveListFilterHelper";

/** Site login portal user (userType 6). Keep 8 for older site accounts if any remain. */
const isSiteDashboardUser = (userType: number) =>
  userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

export type DashboardAttendanceCounts = {
  /** Employees (guards) only */
  onTime: number;
  notIn: number;
  late: number;
  onLeave: number;
  /** Site supervisors only */
  onTimeSiteSupervisors: number;
  notInSiteSupervisors: number;
  lateSiteSupervisors: number;
  onLeaveSiteSupervisors: number;
  onDuty: number;
  /** Pending attendance approvals for employees (guards). */
  pendingApprovals: number;
  pendingApprovalsSiteSupervisors: number;
  /** Pending leave requests for employees (guards). */
  pendingLeaveRequests: number;
  pendingLeaveRequestsSiteSupervisors: number;
  /** Pending manual entries for employees (guards). */
  pendingManualEntries: number;
  pendingManualEntriesSiteSupervisors: number;
  /** Pending attendance approvals linked to penalty deduction (Penalties page tab). */
  pendingPenaltyAttendanceApprovals: number;
  /** Pending manual entries with penalty action (Penalties page tab). */
  pendingPenaltyManualEntries: number;
  /** Pending profile update requests for employees (guards) only. */
  pendingProfileRequests: number;
  pendingEmployeeComplaints: number;
  pendingSiteComplaints: number;
  pendingSiteManagementComplaints: number;
  pendingSiteSupervisorComplaints: number;
  pendingEmployeeSupportTickets: number;
  pendingSiteSupportTickets: number;
  pendingSiteManagementSupportTickets: number;
  pendingSiteSupervisorSupportTickets: number;
  pendingAdminSupportTickets: number;
  pendingPenalties: number;
  pendingPenaltiesSiteSupervisors: number;
  /** Pending missed selfie actions for employees (guards) only. */
  pendingMissedSelfieActions: number;
  pendingAccountDeleteRequests: number;
  pendingAccountDeleteRequestsEmployee: number;
  pendingAccountDeleteRequestsSiteManagement: number;
  pendingAccountDeleteRequestsSiteSupervisor: number;
  pendingAccountDeleteRequestsCompanyRole: number;
  pendingAccountDeleteRequestsCompany: number;
  pendingAccountDeleteRequestsSubAdmin: number;
  pendingSiteManagementIncidentReports: number;
  pendingSiteSupervisorIncidentReports: number;
  pendingGuardIncidentReports: number;
  pendingSiteTasks: number;
  pendingEmployeeTasks: number;
};

const countPendingIncidentReports = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<{
  siteManagement: number;
  siteSupervisor: number;
  guard: number;
}> => {
  const empty = { siteManagement: 0, siteSupervisor: 0, guard: 0 };
  const baseMatch: Record<string, unknown> = {
    isDeleted: 0,
  };

  if (userType === UserType.SITE_MANAGEMENT) {
    const userObjectId = new mongoose.Types.ObjectId(String(userId));
    const pendingMatch = {
      ...baseMatch,
      status: IncidentActionStatus.PENDING,
    };
    // Own reports stay on this panel. Guard and supervisor reports count here only after
    // the company assigns them to this site management.
    const assignedToThisSite = {
      assignType: UserType.SITE_MANAGEMENT,
      assignedTo: userObjectId,
      // Drop the badge once site management submits a response.
      siteStatus: IncidentActionStatus.PENDING,
    };
    const [siteManagement, siteSupervisor, guard] = await Promise.all([
      IncidentReport.countDocuments({
        ...pendingMatch,
        createdByType: UserType.SITE_MANAGEMENT,
        siteManagementId: userObjectId,
      }),
      IncidentReport.countDocuments({
        ...pendingMatch,
        createdByType: UserType.SITE_SUPERVISOR,
        ...assignedToThisSite,
      }),
      IncidentReport.countDocuments({
        ...pendingMatch,
        createdByType: UserType.GUARD,
        ...assignedToThisSite,
      }),
    ]);
    return {
      ...empty,
      siteManagement,
      siteSupervisor,
      guard,
    };
  }

  if (userType === UserType.SITE_SUPERVISOR) {
    const userObjectId = new mongoose.Types.ObjectId(String(userId));
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    const scope: Record<string, unknown> = {
      ...baseMatch,
      status: IncidentActionStatus.PENDING,
      $or: [
        { siteSupervisorId: userObjectId },
        ...(assignedSiteIds.length > 0
          ? [{ siteManagementId: { $in: assignedSiteIds } }]
          : []),
      ],
    };
    const [siteManagement, siteSupervisor, guard] = await Promise.all([
      IncidentReport.countDocuments({
        ...scope,
        createdByType: UserType.SITE_MANAGEMENT,
      }),
      IncidentReport.countDocuments({
        ...scope,
        createdByType: UserType.SITE_SUPERVISOR,
      }),
      IncidentReport.countDocuments({
        ...scope,
        createdByType: UserType.GUARD,
      }),
    ]);
    return {
      siteManagement,
      siteSupervisor,
      guard,
    };
  }

  if (userType === UserType.COMPANY) {
    // Incidents assigned to site management leave the company badge and show on that panel.
    const companyMatch = {
      ...baseMatch,
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      status: IncidentActionStatus.PENDING,
      assignType: { $ne: UserType.SITE_MANAGEMENT },
    };
    const [siteManagement, siteSupervisor, guard] = await Promise.all([
      IncidentReport.countDocuments({
        ...companyMatch,
        createdByType: UserType.SITE_MANAGEMENT,
      }),
      IncidentReport.countDocuments({
        ...companyMatch,
        createdByType: UserType.SITE_SUPERVISOR,
      }),
      IncidentReport.countDocuments({
        ...companyMatch,
        createdByType: UserType.GUARD,
      }),
    ]);
    return {
      siteManagement,
      siteSupervisor,
      guard,
    };
  }

  if (userType === UserType.COMPANY_ROLE) {
    const roleMatch = {
      ...baseMatch,
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      status: IncidentActionStatus.PENDING,
      assignedTo: new mongoose.Types.ObjectId(String(userId)),
    };
    const [siteManagement, siteSupervisor, guard] = await Promise.all([
      IncidentReport.countDocuments({
        ...roleMatch,
        createdByType: UserType.SITE_MANAGEMENT,
      }),
      IncidentReport.countDocuments({
        ...roleMatch,
        createdByType: UserType.SITE_SUPERVISOR,
      }),
      IncidentReport.countDocuments({
        ...roleMatch,
        createdByType: UserType.GUARD,
      }),
    ]);
    return {
      siteManagement,
      siteSupervisor,
      guard,
    };
  }

  return empty;
};

type PendingAccountDeleteByRole = {
  total: number;
  employee: number;
  siteManagement: number;
  siteSupervisor: number;
  companyRole: number;
  company: number;
  subAdmin: number;
};

const emptyPendingAccountDeleteByRole = (): PendingAccountDeleteByRole => ({
  total: 0,
  employee: 0,
  siteManagement: 0,
  siteSupervisor: 0,
  companyRole: 0,
  company: 0,
  subAdmin: 0,
});

const countPendingAccountDeleteRequests = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<PendingAccountDeleteByRole> => {
  const empty = emptyPendingAccountDeleteByRole();
  const baseMatch: Record<string, unknown> = {
    isDeleted: 0,
  };

  // Site Supervisor: pending Guard site actions only (employee bucket).
  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    if (assignedSiteIds.length === 0) return empty;
    const employee = await AccountDeleteRequest.countDocuments({
      ...baseMatch,
      siteManagementId: { $in: assignedSiteIds },
      siteStatus: AccountDeleteRequestStatus.PENDING,
      companyStatus: { $ne: AccountDeleteRequestStatus.APPROVED },
      $or: [
        { requesterUserType: UserType.GUARD },
        { requesterUserType: null },
        { requesterUserType: { $exists: false } },
      ],
    });
    return { ...empty, total: employee, employee };
  }

  // Site Management has no account-delete inbox section
  if (userType === UserType.SITE_MANAGEMENT) {
    return empty;
  }

  if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
    const companyIdStr = String(companyId);
    const companyObjectId = mongoose.Types.ObjectId.isValid(companyIdStr)
      ? new mongoose.Types.ObjectId(companyIdStr)
      : null;
    // Match ObjectId or string companyId (same docs the list API returns).
    const companyInboxBase = {
      ...baseMatch,
      companyId: companyObjectId
        ? { $in: [companyObjectId, companyIdStr] }
        : companyIdStr,
      companyStatus: AccountDeleteRequestStatus.PENDING,
      siteStatus: {
        $in: [
          AccountDeleteRequestStatus.APPROVED,
          AccountDeleteRequestStatus.ESCALATED,
        ],
      },
    };

    // Company Role cannot act on peer Company Role deletes — Company only
    const includeCompanyRoleBucket = userType !== UserType.COMPANY_ROLE;

    const [employee, siteManagement, siteSupervisor, companyRole] = await Promise.all([
      AccountDeleteRequest.countDocuments({
        ...companyInboxBase,
        $or: [
          { requesterUserType: UserType.GUARD },
          { requesterUserType: null },
          { requesterUserType: { $exists: false } },
        ],
      }),
      AccountDeleteRequest.countDocuments({
        ...companyInboxBase,
        requesterUserType: UserType.SITE_MANAGEMENT,
      }),
      AccountDeleteRequest.countDocuments({
        ...companyInboxBase,
        requesterUserType: UserType.SITE_SUPERVISOR,
      }),
      includeCompanyRoleBucket
        ? AccountDeleteRequest.countDocuments({
            ...companyInboxBase,
            requesterUserType: UserType.COMPANY_ROLE,
          })
        : Promise.resolve(0),
    ]);

    return {
      ...empty,
      total: employee + siteManagement + siteSupervisor + companyRole,
      employee,
      siteManagement,
      siteSupervisor,
      companyRole,
    };
  }

  // Admin: Company + Sub-admin pending
  if (userType === UserType.ADMIN) {
    const adminInboxBase = {
      ...baseMatch,
      adminStatus: AccountDeleteRequestStatus.PENDING,
      status: AccountDeleteRequestStatus.PENDING,
    };
    const [company, subAdmin] = await Promise.all([
      AccountDeleteRequest.countDocuments({
        ...adminInboxBase,
        requesterUserType: UserType.COMPANY,
      }),
      AccountDeleteRequest.countDocuments({
        ...adminInboxBase,
        requesterUserType: UserType.SUB_ADMIN,
      }),
    ]);
    return { ...empty, total: company + subAdmin, company, subAdmin };
  }

  // Sub-admin: Company delete requests only (not peer Sub-admin)
  if (userType === UserType.SUB_ADMIN) {
    const company = await AccountDeleteRequest.countDocuments({
      ...baseMatch,
      adminStatus: AccountDeleteRequestStatus.PENDING,
      requesterUserType: UserType.COMPANY,
      status: AccountDeleteRequestStatus.PENDING,
    });
    return { ...empty, total: company, company };
  }

  return empty;
};

type PendingByAssigneeType = { employee: number; siteSupervisor: number };

const emptyPendingByAssignee = (): PendingByAssigneeType => ({
  employee: 0,
  siteSupervisor: 0,
});

const countPendingMissedSelfieActions = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<number> => {
  // Site management is view-only — no actionable badge.
  // Count assignees who can receive selfie reminders (guards + site supervisors).
  if (userType === UserType.SITE_MANAGEMENT) {
    return 0;
  }

  const baseMatch: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(companyId)),
    isDeleted: 0,
    status: {
      $in: [
        SelfieReminderStatus.MISSED,
        SelfieReminderStatus.WARNING,
        SelfieReminderStatus.REASON_SUBMITTED,
      ],
    },
  };

  const pendingOrMissing = (field: string) => ({
    $or: [
      { [field]: AttendanceApprovalStatus.PENDING },
      { [field]: null },
      { [field]: { $exists: false } },
    ],
  });
  const actionStillOpen = {
    $or: [
      { actionStatus: SelfieReminderActionStatus.PENDING },
      { actionStatus: null },
      { actionStatus: { $exists: false } },
    ],
  };

  let match: Record<string, unknown> | null = null;

  if (userType === UserType.SITE_SUPERVISOR) {
    const { getSiteSupervisorAssignedSiteIds } = await import(
      "../utils/helper/siteSupervisorHelper"
    );
    const siteIds = await getSiteSupervisorAssignedSiteIds(String(userId), String(companyId));
    if (!siteIds.length) return 0;
    match = {
      ...baseMatch,
      siteId: { $in: siteIds.map((id) => new mongoose.Types.ObjectId(String(id))) },
      $and: [
        pendingOrMissing("siteStatus"),
        pendingOrMissing("companyStatus"),
        actionStillOpen,
      ],
    };
  } else if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
    match = {
      ...baseMatch,
      siteStatus: {
        $in: [
          AttendanceApprovalStatus.APPROVED,
          AttendanceApprovalStatus.REJECTED,
          AttendanceApprovalStatus.ESCALATED,
        ],
      },
      $and: [pendingOrMissing("companyStatus"), actionStillOpen],
    };
  }

  if (!match) return 0;

  const result = await SelfieReminderRequest.aggregate([
    { $match: match },
    {
      $lookup: {
        from: "users",
        localField: "guardId",
        foreignField: "_id",
        as: "assignee",
        pipeline: [
          {
            $match: {
              userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
            },
          },
          { $project: { _id: 1 } },
        ],
      },
    },
    { $match: { "assignee.0": { $exists: true } } },
    { $count: "total" },
  ]);

  return result[0]?.total ?? 0;
};

const countPendingPenalties = async (
  companyId: unknown,
  userType: number,
  _userId: unknown
): Promise<PendingByAssigneeType> => {
  // Sites issue penalties; only company/supervisor need a pending review count.
  if (isSiteDashboardUser(userType)) return emptyPendingByAssignee();

  const result = await Penalty.aggregate([
    {
      $match: {
        status: PenaltyStatus.PENDING,
        companyId: new mongoose.Types.ObjectId(String(companyId)),
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "guardId",
        foreignField: "_id",
        as: "assignee",
        pipeline: [{ $project: { userType: 1 } }],
      },
    },
    { $unwind: { path: "$assignee", preserveNullAndEmptyArrays: false } },
    {
      $group: {
        _id: {
          $ifNull: ["$assigneeUserType", "$assignee.userType"],
        },
        count: { $sum: 1 },
      },
    },
  ]);

  const counts = emptyPendingByAssignee();
  for (const row of result) {
    if (row._id === UserType.SITE_SUPERVISOR) counts.siteSupervisor = row.count;
    else if (row._id === UserType.GUARD) counts.employee = row.count;
  }
  return counts;
};

const countPendingAttendanceApprovals = async (
  companyId: unknown,
  userType: number,
  userId: unknown,
  options?: { penaltyLinkedOnly?: boolean }
): Promise<PendingByAssigneeType> => {
  const match: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(companyId)),
    isDeleted: 0,
  };
  if (options?.penaltyLinkedOnly) {
    // Same day-final actions as the Penalties → Attendance Approvals tab.
    match.rejectionActionType = {
      $in: [
        AttendanceRejectionActionType.FULL_DAY_ABSENT,
        AttendanceRejectionActionType.HALF_DAY_LEAVE,
        AttendanceRejectionActionType.PENALTY_DEDUCTION,
      ],
    };
    match.penaltyRevoked = { $ne: true };
  }
  if (userType === UserType.SITE_MANAGEMENT) {
    match.siteManagementId = new mongoose.Types.ObjectId(String(userId));
  } else if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    if (assignedSiteIds.length === 0) return emptyPendingByAssignee();
    match.siteManagementId = { $in: assignedSiteIds };
  }

  const filterBy = isSiteDashboardUser(userType) ? "site" : "company";
  const extraFilters = isSiteDashboardUser(userType)
    ? { companyStatus: AttendanceApprovalStatus.PENDING }
    : {
        // Company pending includes site-approved / escalated / site-rejected (company still finalizes).
        siteStatusIn: [
          AttendanceApprovalStatus.APPROVED,
          AttendanceApprovalStatus.ESCALATED,
          AttendanceApprovalStatus.REJECTED,
        ],
      };
  const result = await AttendanceApproval.aggregate([
    { $match: match },
    {
      $lookup: {
        from: "users",
        localField: "guardId",
        foreignField: "_id",
        as: "assignee",
        pipeline: [{ $project: { userType: 1 } }],
      },
    },
    { $unwind: { path: "$assignee", preserveNullAndEmptyArrays: false } },
    // Site Supervisor attendance skips site approval (company-only) — same as list API.
    {
      $addFields: {
        siteStatus: {
          $cond: [
            {
              $and: [
                { $eq: ["$assignee.userType", UserType.SITE_SUPERVISOR] },
                {
                  $eq: [
                    { $ifNull: ["$siteStatus", AttendanceApprovalStatus.PENDING] },
                    AttendanceApprovalStatus.PENDING,
                  ],
                },
              ],
            },
            AttendanceApprovalStatus.APPROVED,
            "$siteStatus",
          ],
        },
      },
    },
    ...buildApprovalStatusAggregationStages(
      AttendanceApprovalStatus.PENDING,
      filterBy,
      extraFilters
    ),
    {
      $group: {
        _id: "$assignee.userType",
        count: { $sum: 1 },
      },
    },
  ]);

  const counts = emptyPendingByAssignee();
  for (const row of result) {
    if (row._id === UserType.SITE_SUPERVISOR) counts.siteSupervisor = row.count;
    else if (row._id === UserType.GUARD) counts.employee = row.count;
  }
  return counts;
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
    // Company pending = company still pending AND site already approved, rejected, or escalated.
    return {
      $and: [
        pendingStatusMatch,
        {
          siteStatus: {
            $in: [
              LeaveApprovalStatus.APPROVED,
              LeaveApprovalStatus.REJECTED,
              LeaveApprovalStatus.ESCALATED,
            ],
          },
        },
      ],
    };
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
): Promise<PendingByAssigneeType> => {
  const baseMatch: Record<string, unknown> = {
    isDeleted: 0,
    isCancelled: { $ne: true },
  };

  const countForUserType = async (
    userIds: mongoose.Types.ObjectId[],
    filterBy: "site" | "company"
  ) => {
    if (!userIds.length) return 0;
    return Leave.countDocuments({
      ...baseMatch,
      userId: { $in: userIds },
      ...pendingLeaveMatch(filterBy),
    });
  };

  const splitAssigneeCounts = async (
    subjectIds: mongoose.Types.ObjectId[],
    filterBy: "site" | "company"
  ): Promise<PendingByAssigneeType> => {
    if (!subjectIds.length) return emptyPendingByAssignee();

    const assignees = await User.find({
      _id: { $in: subjectIds },
      userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
      isDeleted: 0,
    })
      .select("_id userType")
      .lean();

    const employeeIds = assignees
      .filter((u) => u.userType === UserType.GUARD)
      .map((u) => u._id as mongoose.Types.ObjectId);
    const ssIds = assignees
      .filter((u) => u.userType === UserType.SITE_SUPERVISOR)
      .map((u) => u._id as mongoose.Types.ObjectId);

    const [employee, siteSupervisor] = await Promise.all([
      countForUserType(employeeIds, filterBy),
      countForUserType(ssIds, filterBy),
    ]);
    return { employee, siteSupervisor };
  };

  // Site Management / Site Supervisor: site-pending leaves for people on their sites
  // (same subject scope as getSiteLeaveList). SS must use assigned site ids — not userId as siteManagementId.
  if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
    const siteScopeIds =
      userType === UserType.SITE_MANAGEMENT
        ? [new mongoose.Types.ObjectId(String(userId))]
        : await getSiteSupervisorAssignedSiteIds(userId, companyId);

    if (!siteScopeIds.length) return emptyPendingByAssignee();

    const subjectIds = await getLeaveSubjectUserIdsAssignedToSites(
      siteScopeIds,
      String(companyId)
    );
    return splitAssigneeCounts(subjectIds, "site");
  }

  const assignees = await User.find({
    companyId,
    userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
    isDeleted: 0,
  })
    .select("_id userType")
    .lean();

  const employeeIds = assignees
    .filter((u) => u.userType === UserType.GUARD)
    .map((u) => u._id as mongoose.Types.ObjectId);
  const ssIds = assignees
    .filter((u) => u.userType === UserType.SITE_SUPERVISOR)
    .map((u) => u._id as mongoose.Types.ObjectId);

  const [employee, siteSupervisor] = await Promise.all([
    countForUserType(employeeIds, "company"),
    countForUserType(ssIds, "company"),
  ]);
  return { employee, siteSupervisor };
};

const countPendingManualEntries = async (
  companyId: unknown,
  userType: number,
  userId: unknown,
  options?: { penaltyLinkedOnly?: boolean }
): Promise<PendingByAssigneeType> => {
  // Sites create manual entries; only company/supervisor need a pending review count.
  if (isSiteDashboardUser(userType)) return emptyPendingByAssignee();

  const match: Record<string, unknown> = {
    companyId: new mongoose.Types.ObjectId(String(companyId)),
    isDeleted: 0,
    status: ManualEntryRequestStatus.PENDING,
  };
  if (options?.penaltyLinkedOnly) {
    // Same day-final actions as the Penalties → Manual Attendance Entry tab.
    match.actionType = {
      $in: [
        ManualEntryActionType.PENALTY_DEDUCTION,
        ManualEntryActionType.HALF_DAY,
        ManualEntryActionType.ABSENT,
      ],
    };
  }

  const result = await ManualEntryRequest.aggregate([
    { $match: match },
    {
      $lookup: {
        from: "users",
        localField: "guardId",
        foreignField: "_id",
        as: "assignee",
        pipeline: [{ $project: { userType: 1 } }],
      },
    },
    { $unwind: { path: "$assignee", preserveNullAndEmptyArrays: false } },
    {
      $group: {
        _id: "$assignee.userType",
        count: { $sum: 1 },
      },
    },
  ]);

  const counts = emptyPendingByAssignee();
  for (const row of result) {
    if (row._id === UserType.SITE_SUPERVISOR) counts.siteSupervisor = row.count;
    else if (row._id === UserType.GUARD) counts.employee = row.count;
  }
  return counts;
};

const countPendingProfileRequests = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<number> => {
  // Site Management: Employee Requests are view-only — no actionable pending badge.
  // Profile update requests apply to employees (guards) only.
  if (userType === UserType.SITE_MANAGEMENT) {
    return 0;
  }

  const match: Record<string, unknown> = {};

  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    if (assignedSiteIds.length === 0) return 0;
    match.siteManagementId = { $in: assignedSiteIds };
    match.siteStatus = ProfileUpdateStatus.PENDING;
  } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
    match.companyId = new mongoose.Types.ObjectId(String(companyId));
    match.companyStatus = ProfileUpdateStatus.PENDING;
    match.siteStatus = { $in: [ProfileUpdateStatus.APPROVED, ProfileUpdateStatus.ESCALATED] };
  } else {
    return 0;
  }

  const result = await ProfileUpdateRequest.aggregate([
    { $match: match },
    {
      $lookup: {
        from: "users",
        localField: "guardId",
        foreignField: "_id",
        as: "assignee",
        pipeline: [
          { $match: { userType: UserType.GUARD } },
          { $project: { _id: 1 } },
        ],
      },
    },
    { $match: { "assignee.0": { $exists: true } } },
    { $count: "total" },
  ]);

  return result[0]?.total ?? 0;
};

const countPendingComplaints = async (
  companyId: unknown,
  userType: number,
  userId: unknown,
  roleId?: unknown
): Promise<{
  employee: number;
  site: number;
  siteManagement: number;
  siteSupervisor: number;
}> => {
  const empty = { employee: 0, site: 0, siteManagement: 0, siteSupervisor: 0 };
  // A reply that sets In Progress drops the assignee badge, the same way a support reply sets Response.
  // An escalated complaint is unfinished work: count it until it is resolved or closed, even if already answered.
  const actionableMatch: Record<string, unknown> = {
    status: ComplainStatus.PENDING,
  };
  const escalatedUnresolvedMatch: Record<string, unknown> = {
    reviewStatus: ComplainReviewStatus.ESCALATED,
    status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
  };
  const statusClause = (includeEscalatedUnresolved: boolean): Record<string, unknown> =>
    includeEscalatedUnresolved
      ? { $or: [actionableMatch, escalatedUnresolvedMatch] }
      : actionableMatch;

  const countByComplainType = (
    complainType: ComplainType | ComplainType[],
    extraMatch: Record<string, unknown>,
    includeEscalatedUnresolved = false
  ) =>
    Complain.countDocuments({
      isDeleted: 0,
      complainType: Array.isArray(complainType) ? { $in: complainType } : complainType,
      $and: [extraMatch, statusClause(includeEscalatedUnresolved)],
    });

  const countSiteComplaintsByCreatorType = async (
    creatorType: number,
    extraMatch: Record<string, unknown>,
    includeEscalatedUnresolved = false
  ) => {
    const creators = await User.find({
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      userType: creatorType,
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    if (!creators.length) return 0;
    const complainType =
      creatorType === UserType.SITE_SUPERVISOR
        ? {
            $in: [ComplainType.SITE_SUPERVISOR, ComplainType.SITE_MANAGEMENT],
          }
        : ComplainType.SITE_MANAGEMENT;
    return Complain.countDocuments({
      isDeleted: 0,
      complainType,
      userId: { $in: creators.map((u) => u._id) },
      $and: [extraMatch, statusClause(includeEscalatedUnresolved)],
    });
  };

  if (userType === UserType.SITE_MANAGEMENT) {
    const assignedMatch = {
      assignToSiteManagementId: new mongoose.Types.ObjectId(String(userId)),
      assignType: ComplainAssignType.SITE_MANAGER,
      reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
    };
    const [siteManagement, employee, siteSupervisor] = await Promise.all([
      Complain.countDocuments({
        isDeleted: 0,
        ...actionableMatch,
        userId: new mongoose.Types.ObjectId(String(userId)),
        complainType: ComplainType.SITE_MANAGEMENT,
      }),
      countByComplainType(ComplainType.GUARD, assignedMatch),
      countByComplainType(ComplainType.SITE_SUPERVISOR, assignedMatch),
    ]);
    return {
      ...empty,
      employee,
      siteManagement,
      siteSupervisor,
    };
  }

  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedMatch = {
      assignToSiteSupervisorId: new mongoose.Types.ObjectId(String(userId)),
      assignType: ComplainAssignType.SITE_SUPERVISOR,
      reviewStatus: { $in: POST_APPROVAL_COMPLAIN_REVIEW_STATUSES },
    };
    const [employee, siteSupervisor] = await Promise.all([
      countByComplainType(ComplainType.GUARD, assignedMatch),
      countByComplainType(ComplainType.SITE_SUPERVISOR, assignedMatch),
    ]);
    return {
      ...empty,
      employee,
      site: siteSupervisor,
      siteSupervisor,
    };
  }

  if (userType === UserType.COMPANY) {
    const companyObjectId = new mongoose.Types.ObjectId(String(companyId));
    const companyReviewMatch = {
      companyId: companyObjectId,
      reviewStatus: ComplainReviewStatus.PENDING_REVIEW,
    };
    // No CEO user or no complaint permission: escalation clears the assignee and returns the complaint here.
    const companyEscalationFallbackMatch = {
      companyId: companyObjectId,
      ...escalatedUnresolvedMatch,
      assignType: null as null,
      assignToRoleId: null as null,
      assignToSiteManagementId: null as null,
      assignToSiteSupervisorId: null as null,
    };
    const [employee, siteManagement, siteSupervisor, escalatedEmployee, escalatedSiteManagement, escalatedSiteSupervisor] =
      await Promise.all([
        countByComplainType(ComplainType.GUARD, companyReviewMatch),
        countSiteComplaintsByCreatorType(UserType.SITE_MANAGEMENT, companyReviewMatch),
        countSiteComplaintsByCreatorType(UserType.SITE_SUPERVISOR, companyReviewMatch),
        countByComplainType(ComplainType.GUARD, companyEscalationFallbackMatch, true),
        countSiteComplaintsByCreatorType(UserType.SITE_MANAGEMENT, companyEscalationFallbackMatch, true),
        countSiteComplaintsByCreatorType(UserType.SITE_SUPERVISOR, companyEscalationFallbackMatch, true),
      ]);
    return {
      ...empty,
      employee: employee + escalatedEmployee,
      siteManagement: siteManagement + escalatedSiteManagement,
      siteSupervisor: siteSupervisor + escalatedSiteSupervisor,
      site: siteManagement + escalatedSiteManagement + siteSupervisor + escalatedSiteSupervisor,
    };
  }

  if (userType === UserType.COMPANY_ROLE) {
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
    const reviewStatuses = isCeo
      ? [ComplainReviewStatus.APPROVED, ComplainReviewStatus.ESCALATED]
      : [ComplainReviewStatus.APPROVED];
    const accessFilter = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      $or: [
        {
          assignType: ComplainAssignType.ROLE,
          assignToRoleId: effectiveRoleId,
          reviewStatus: { $in: reviewStatuses },
          $or: [{ assignToUserIds: { $size: 0 } }, { assignToUserIds: { $exists: false } }],
        },
        {
          assignToUserIds: new mongoose.Types.ObjectId(String(userId)),
          reviewStatus: { $in: reviewStatuses },
        },
      ],
    };
    const [employee, siteManagement, siteSupervisor] = await Promise.all([
      countByComplainType(ComplainType.GUARD, accessFilter, isCeo),
      countSiteComplaintsByCreatorType(UserType.SITE_MANAGEMENT, accessFilter, isCeo),
      countSiteComplaintsByCreatorType(UserType.SITE_SUPERVISOR, accessFilter, isCeo),
    ]);
    return {
      ...empty,
      employee,
      siteManagement,
      siteSupervisor,
      site: siteManagement + siteSupervisor,
    };
  }

  return empty;
};

/** Pending task badges:
 * - Site management / company → completed work awaiting approval on tasks they created
 * - Site supervisor → open supervisor-assigned work still within deadline + employee approvals they created
 */
const countPendingTasks = async (
  companyId: unknown,
  userType: number,
  userId: unknown
): Promise<{ site: number; employee: number }> => {
  const empty = { site: 0, employee: 0 };

  if (userType === UserType.SITE_SUPERVISOR) {
    const siteObjectId = new mongoose.Types.ObjectId(String(userId));
    const companyObjectId = new mongoose.Types.ObjectId(String(companyId));

    // Supervisor-assigned open work still within deadline (excludes Incomplete).
    const openSiteTasks = await ScheduledTask.find({
      isDeleted: 0,
      userType: UserType.SITE_SUPERVISOR,
      siteSupervisorId: siteObjectId,
      status: {
        $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED],
      },
    })
      .select("userType endDate startDate scheduleId status attempts")
      .lean();

    const withDeadline = await attachDeadlineAtToScheduledTasks(
      openSiteTasks,
      String(companyId)
    );
    const now = new Date();
    const site = withDeadline.filter((row) => !isPastDeadline(row.deadlineAt, now)).length;

    // Employee tasks created by this supervisor, completed, waiting for approval.
    const employeeRows = await ScheduledTask.aggregate<{ count: number }>([
      {
        $match: {
          isDeleted: 0,
          userType: UserType.GUARD,
          status: TaskStatus.COMPLETED,
          isApproved: TaskApprovedStatus.PENDING,
          $or: [{ siteSupervisorId: siteObjectId }, { siteManagementId: siteObjectId }],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "assignee",
          pipeline: [{ $project: { companyId: 1, isDeleted: 1 } }, { $limit: 1 }],
        },
      },
      { $unwind: { path: "$assignee", preserveNullAndEmptyArrays: false } },
      {
        $match: {
          "assignee.companyId": companyObjectId,
          "assignee.isDeleted": 0,
        },
      },
      {
        $lookup: {
          from: "tasks",
          localField: "taskId",
          foreignField: "_id",
          as: "task",
        },
      },
      { $unwind: { path: "$task", preserveNullAndEmptyArrays: false } },
      {
        $match: {
          "task.isDeleted": 0,
          "task.createdBy": siteObjectId,
        },
      },
      { $count: "count" },
    ]);

    return {
      site,
      employee: employeeRows[0]?.count ?? 0,
    };
  }

  if ([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT].includes(userType)) {
    const companyObjectId = new mongoose.Types.ObjectId(String(companyId));
    const rows = await ScheduledTask.aggregate<{ _id: number; count: number }>([
      {
        $match: {
          isDeleted: 0,
          status: TaskStatus.COMPLETED,
          isApproved: TaskApprovedStatus.PENDING,
          userType: { $in: [UserType.SITE_SUPERVISOR, UserType.GUARD] },
        },
      },
      {
        $lookup: {
          from: "users",
          let: { guardId: "$guardId", siteSupervisorId: "$siteSupervisorId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$_id", "$$guardId"] },
                    { $eq: ["$_id", "$$siteSupervisorId"] },
                  ],
                },
              },
            },
            { $project: { companyId: 1, isDeleted: 1 } },
            { $limit: 1 },
          ],
          as: "assignee",
        },
      },
      { $unwind: { path: "$assignee", preserveNullAndEmptyArrays: false } },
      {
        $match: {
          "assignee.companyId": companyObjectId,
          "assignee.isDeleted": 0,
        },
      },
      {
        $lookup: {
          from: "tasks",
          localField: "taskId",
          foreignField: "_id",
          as: "task",
        },
      },
      { $unwind: { path: "$task", preserveNullAndEmptyArrays: false } },
      {
        $match: {
          "task.isDeleted": 0,
          "task.createdBy": new mongoose.Types.ObjectId(String(userId)),
        },
      },
      {
        $group: {
          _id: "$userType",
          count: { $sum: 1 },
        },
      },
    ]);

    const result = { ...empty };
    for (const row of rows) {
      if (row._id === UserType.SITE_SUPERVISOR) result.site = row.count;
      if (row._id === UserType.GUARD) result.employee = row.count;
    }
    return result;
  }

  return empty;
};

const countPendingSupportTickets = async (
  companyId: unknown,
  userType: number,
  userId: unknown,
  roleId?: unknown
): Promise<{
  admin: number;
  employee: number;
  site: number;
  siteManagement: number;
  siteSupervisor: number;
}> => {
  const empty = { admin: 0, employee: 0, site: 0, siteManagement: 0, siteSupervisor: 0 };
  // A reply sets status to RESPONSE and drops the assignee badge.
  // An escalated ticket is unfinished work: count it until it is closed, even if already answered.
  const openTicketMatch: Record<string, unknown> = {
    isDeleted: 0,
    status: SupportTicketStatus.OPEN,
  };
  const escalatedUnresolvedMatch: Record<string, unknown> = {
    reviewStatus: SupportTicketReviewStatus.ESCALATED,
    status: { $ne: SupportTicketStatus.CLOSE },
  };

  const countByTicketUserType = (
    ticketUserType: number | number[],
    extraMatch: Record<string, unknown>,
    includeEscalatedUnresolved = false
  ) =>
    SupportTicket.countDocuments({
      isDeleted: 0,
      userType: Array.isArray(ticketUserType) ? { $in: ticketUserType } : ticketUserType,
      $and: [
        extraMatch,
        includeEscalatedUnresolved
          ? { $or: [openTicketMatch, escalatedUnresolvedMatch] }
          : openTicketMatch,
      ],
    });

  if (userType === UserType.SITE_MANAGEMENT) {
    const assignedMatch = {
      assignToSiteManagementId: new mongoose.Types.ObjectId(String(userId)),
      assignType: SupportTicketAssignType.SITE_MANAGER,
      reviewStatus: { $in: POST_APPROVAL_REVIEW_STATUSES },
    };
    const [siteManagement, employee, siteSupervisor] = await Promise.all([
      SupportTicket.countDocuments({
        ...openTicketMatch,
        userId: new mongoose.Types.ObjectId(String(userId)),
        userType: UserType.SITE_MANAGEMENT,
      }),
      countByTicketUserType(UserType.GUARD, assignedMatch),
      countByTicketUserType(UserType.SITE_SUPERVISOR, assignedMatch),
    ]);
    return {
      ...empty,
      employee,
      siteManagement,
      siteSupervisor,
    };
  }

  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedMatch = {
      assignToSiteSupervisorId: new mongoose.Types.ObjectId(String(userId)),
      assignType: SupportTicketAssignType.SITE,
      reviewStatus: { $in: POST_APPROVAL_REVIEW_STATUSES },
    };
    const [employee, siteSupervisor] = await Promise.all([
      countByTicketUserType(UserType.GUARD, assignedMatch),
      countByTicketUserType(UserType.SITE_SUPERVISOR, assignedMatch),
    ]);
    return {
      ...empty,
      employee,
      site: siteSupervisor,
      siteSupervisor,
    };
  }

  // Platform admin sees company-created tickets awaiting action.
  if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
    const admin = await SupportTicket.countDocuments({
      isDeleted: 0,
      status: SupportTicketStatus.OPEN,
      userType: { $in: [UserType.COMPANY, UserType.COMPANY_ROLE] },
    });
    return { ...empty, admin };
  }

  if (userType === UserType.COMPANY) {
    const companyUsers = await User.find({
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    })
      .select("_id")
      .lean();
    const companyUserIds = companyUsers.map((user) => user._id);
    const companyReviewMatch = {
      userId: {
        $in: [...companyUserIds, new mongoose.Types.ObjectId(String(companyId))],
      },
      reviewStatus: SupportTicketReviewStatus.PENDING_REVIEW,
    };
    const companyUserMatch = {
      userId: {
        $in: [...companyUserIds, new mongoose.Types.ObjectId(String(companyId))],
      },
    };
    // No CEO user or no support permission: escalation clears the assignee and returns the ticket here.
    const companyEscalationFallbackMatch = {
      ...companyUserMatch,
      ...escalatedUnresolvedMatch,
      assignType: null as null,
      assignToRoleId: null as null,
      assignToSiteManagementId: null as null,
      assignToSiteSupervisorId: null as null,
    };
    const [employee, siteManagement, siteSupervisor, escalatedEmployee, escalatedSiteManagement, escalatedSiteSupervisor] =
      await Promise.all([
        countByTicketUserType(UserType.GUARD, companyReviewMatch),
        countByTicketUserType(UserType.SITE_MANAGEMENT, companyReviewMatch),
        countByTicketUserType(UserType.SITE_SUPERVISOR, companyReviewMatch),
        countByTicketUserType(UserType.GUARD, companyEscalationFallbackMatch, true),
        countByTicketUserType(UserType.SITE_MANAGEMENT, companyEscalationFallbackMatch, true),
        countByTicketUserType(UserType.SITE_SUPERVISOR, companyEscalationFallbackMatch, true),
      ]);
    return {
      ...empty,
      employee: employee + escalatedEmployee,
      siteManagement: siteManagement + escalatedSiteManagement,
      siteSupervisor: siteSupervisor + escalatedSiteSupervisor,
      site: siteManagement + escalatedSiteManagement + siteSupervisor + escalatedSiteSupervisor,
    };
  }

  if (userType === UserType.COMPANY_ROLE) {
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
    const [employee, siteManagement, siteSupervisor] = await Promise.all([
      countByTicketUserType(UserType.GUARD, accessFilter, isCeo),
      countByTicketUserType(UserType.SITE_MANAGEMENT, accessFilter, isCeo),
      countByTicketUserType(UserType.SITE_SUPERVISOR, accessFilter, isCeo),
    ]);
    return {
      ...empty,
      employee,
      siteManagement,
      siteSupervisor,
      site: siteManagement + siteSupervisor,
    };
  }

  return empty;
};

export const buildDashboardAttendanceSummary = async (
  req: Request
): Promise<DashboardAttendanceCounts> => {
  const { userType, _id, roleId } = req.user;
  const companyId = await getCompanyId(req);
  const [
    pendingApprovalsByType,
    pendingLeaveRequestsByType,
    pendingManualEntriesByType,
    pendingPenaltyAttendanceApprovalsByType,
    pendingPenaltyManualEntriesByType,
    pendingProfileRequests,
    pendingComplaintCounts,
    pendingSupportTicketCounts,
    pendingPenaltiesByType,
    pendingMissedSelfieActions,
    pendingAccountDeleteByRole,
    pendingIncidentCounts,
    pendingTaskCounts,
  ] = await Promise.all([
    countPendingAttendanceApprovals(companyId, userType, _id),
    countPendingLeaveRequests(companyId, userType, _id),
    countPendingManualEntries(companyId, userType, _id),
    countPendingAttendanceApprovals(companyId, userType, _id, {
      penaltyLinkedOnly: true,
    }),
    countPendingManualEntries(companyId, userType, _id, {
      penaltyLinkedOnly: true,
    }),
    countPendingProfileRequests(companyId, userType, _id),
    countPendingComplaints(companyId, userType, _id, roleId),
    countPendingSupportTickets(companyId, userType, _id, roleId),
    countPendingPenalties(companyId, userType, _id),
    countPendingMissedSelfieActions(companyId, userType, _id),
    countPendingAccountDeleteRequests(companyId, userType, _id),
    countPendingIncidentReports(companyId, userType, _id),
    countPendingTasks(companyId, userType, _id),
  ]);

  const pendingAccountDeleteRequests = pendingAccountDeleteByRole.total;
  const pendingAccountDeleteRequestsEmployee = pendingAccountDeleteByRole.employee;
  const pendingAccountDeleteRequestsSiteManagement =
    pendingAccountDeleteByRole.siteManagement;
  const pendingAccountDeleteRequestsSiteSupervisor =
    pendingAccountDeleteByRole.siteSupervisor;
  const pendingAccountDeleteRequestsCompanyRole =
    pendingAccountDeleteByRole.companyRole;
  const pendingAccountDeleteRequestsCompany = pendingAccountDeleteByRole.company;
  const pendingAccountDeleteRequestsSubAdmin = pendingAccountDeleteByRole.subAdmin;

  const pendingApprovals = pendingApprovalsByType.employee;
  const pendingApprovalsSiteSupervisors = pendingApprovalsByType.siteSupervisor;
  const pendingLeaveRequests = pendingLeaveRequestsByType.employee;
  const pendingLeaveRequestsSiteSupervisors = pendingLeaveRequestsByType.siteSupervisor;
  const pendingManualEntries = pendingManualEntriesByType.employee;
  const pendingManualEntriesSiteSupervisors = pendingManualEntriesByType.siteSupervisor;
  const pendingPenaltyAttendanceApprovals =
    pendingPenaltyAttendanceApprovalsByType.employee +
    pendingPenaltyAttendanceApprovalsByType.siteSupervisor;
  const pendingPenaltyManualEntries =
    pendingPenaltyManualEntriesByType.employee +
    pendingPenaltyManualEntriesByType.siteSupervisor;
  const pendingPenalties = pendingPenaltiesByType.employee;
  const pendingPenaltiesSiteSupervisors = pendingPenaltiesByType.siteSupervisor;

  const empty: DashboardAttendanceCounts = {
    onTime: 0,
    notIn: 0,
    late: 0,
    onLeave: 0,
    onTimeSiteSupervisors: 0,
    notInSiteSupervisors: 0,
    lateSiteSupervisors: 0,
    onLeaveSiteSupervisors: 0,
    onDuty: 0,
    pendingApprovals: 0,
    pendingApprovalsSiteSupervisors: 0,
    pendingLeaveRequests: 0,
    pendingLeaveRequestsSiteSupervisors: 0,
    pendingManualEntries: 0,
    pendingManualEntriesSiteSupervisors: 0,
    pendingPenaltyAttendanceApprovals: 0,
    pendingPenaltyManualEntries: 0,
    pendingProfileRequests: 0,
    pendingEmployeeComplaints: pendingComplaintCounts.employee,
    pendingSiteComplaints: pendingComplaintCounts.site,
    pendingSiteManagementComplaints: pendingComplaintCounts.siteManagement,
    pendingSiteSupervisorComplaints: pendingComplaintCounts.siteSupervisor,
    pendingEmployeeSupportTickets: pendingSupportTicketCounts.employee,
    pendingSiteSupportTickets: pendingSupportTicketCounts.site,
    pendingSiteManagementSupportTickets: pendingSupportTicketCounts.siteManagement,
    pendingSiteSupervisorSupportTickets: pendingSupportTicketCounts.siteSupervisor,
    pendingAdminSupportTickets: pendingSupportTicketCounts.admin,
    pendingPenalties: 0,
    pendingPenaltiesSiteSupervisors: 0,
    pendingMissedSelfieActions: 0,
    pendingAccountDeleteRequests,
    pendingAccountDeleteRequestsEmployee,
    pendingAccountDeleteRequestsSiteManagement,
    pendingAccountDeleteRequestsSiteSupervisor,
    pendingAccountDeleteRequestsCompanyRole,
    pendingAccountDeleteRequestsCompany,
    pendingAccountDeleteRequestsSubAdmin,
    pendingSiteManagementIncidentReports: pendingIncidentCounts.siteManagement,
    pendingSiteSupervisorIncidentReports: pendingIncidentCounts.siteSupervisor,
    pendingGuardIncidentReports: pendingIncidentCounts.guard,
    pendingSiteTasks: pendingTaskCounts.site,
    pendingEmployeeTasks: pendingTaskCounts.employee,
  };

  // Platform admin only needs support-ticket pending badges from this summary.
  if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
    return empty;
  }

  /** Today stats are 0, but pending badges must still use the computed counts. */
  const emptyTodayWithPending: DashboardAttendanceCounts = {
    ...empty,
    pendingApprovals,
    pendingApprovalsSiteSupervisors,
    pendingLeaveRequests,
    pendingLeaveRequestsSiteSupervisors,
    pendingManualEntries,
    pendingManualEntriesSiteSupervisors,
    pendingPenaltyAttendanceApprovals,
    pendingPenaltyManualEntries,
    pendingProfileRequests,
    pendingPenalties,
    pendingPenaltiesSiteSupervisors,
    pendingMissedSelfieActions,
    pendingAccountDeleteRequests,
    pendingAccountDeleteRequestsEmployee,
    pendingAccountDeleteRequestsSiteManagement,
    pendingAccountDeleteRequestsSiteSupervisor,
    pendingAccountDeleteRequestsCompanyRole,
    pendingAccountDeleteRequestsCompany,
    pendingAccountDeleteRequestsSubAdmin,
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
  if (isSiteDashboardUser(userType)) schedulingQuery.siteManagementId = _id;

  const schedules = await Scheduling.find(schedulingQuery).select("assigneeId shiftId").lean();

  const guardShiftMap: Record<string, string> = {};
  for (const s of schedules) {
    const gid = s.assigneeId?.toString();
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
  if (isSiteDashboardUser(userType)) {
    dailyAttendanceQuery.assigneeId = {
      $in: scheduledGuardIds.map((id) => new mongoose.Types.ObjectId(id)),
    };
  }
  const dailyRecords = await DailyAttendance.find(dailyAttendanceQuery).select("assigneeId status").lean();

  const dailyStatusMap: Record<string, number> = {};
  dailyRecords.forEach((d) => {
    const assigneeId = d.assigneeId?.toString();
    if (!assigneeId) return;
    dailyStatusMap[assigneeId] = d.status;
  });

  const dailyGuardIds = Object.keys(dailyStatusMap);
  const allCandidateGuardIds = [...new Set([...scheduledGuardIds, ...dailyGuardIds])];

  const existingUsers = await User.find({
    _id: { $in: allCandidateGuardIds.map((id) => new mongoose.Types.ObjectId(id)) },
    userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
    isDeleted: 0,
  })
    .select("_id userType")
    .lean();
  const userTypeById: Record<string, number> = {};
  const guardIds = existingUsers.map((u) => {
    const id = u._id.toString();
    userTypeById[id] = Number(u.userType);
    return id;
  });

  if (guardIds.length === 0) {
    return emptyTodayWithPending;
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
    return emptyTodayWithPending;
  }

  const todayAttendances = await Attendance.find({
    userId: { $in: guardIds.map((id) => new mongoose.Types.ObjectId(id)) },
    checkIn: { $gte: startOfDay, $lte: endOfDay },
    isDeleted: 0,
  })
    .select("userId checkIn gracePolicySnapshot.lateCheckInTime")
    .lean();

  const guardCheckInMap: Record<string, { checkIn: Date; graceMinutes: number }> = {};
  todayAttendances.forEach((a) => {
    const gid = a.userId?.toString();
    if (!gid) return;
    const existing = guardCheckInMap[gid];
    if (!existing || a.checkIn < existing.checkIn) {
      guardCheckInMap[gid] = {
        checkIn: a.checkIn,
        graceMinutes:
          a.gracePolicySnapshot?.lateCheckInTime ?? DEFAULT_LATE_CHECK_IN_MINUTES,
      };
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
  const onDuty = new Set(
    openSessionRows.map((row) => row.userId?.toString()).filter((id): id is string => Boolean(id))
  ).size;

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
  const onLeaveGuardIdSet = new Set(
    leaveRows.map((row) => row._id?.toString()).filter((id): id is string => Boolean(id))
  );

  let onTime = 0;
  let late = 0;
  let notIn = 0;
  let onTimeSiteSupervisors = 0;
  let lateSiteSupervisors = 0;
  let notInSiteSupervisors = 0;

  const isSiteSupervisorId = (id: string) =>
    userTypeById[id] === UserType.SITE_SUPERVISOR;

  const recordCheckInTiming = (personId: string) => {
    const checkInRecord = guardCheckInMap[personId];
    if (!checkInRecord) return false;

    const startTimeStr = shiftStartMap[guardShiftMap[personId]];
    const bumpLate = () => {
      if (isSiteSupervisorId(personId)) lateSiteSupervisors++;
      else late++;
    };
    const bumpOnTime = () => {
      if (isSiteSupervisorId(personId)) onTimeSiteSupervisors++;
      else onTime++;
    };

    if (startTimeStr) {
      const [hh, mm] = startTimeStr.split(":").map(Number);
      const shiftStartUtc = nowInZone
        .clone()
        .startOf("day")
        .set({ hour: hh, minute: mm, second: 0, millisecond: 0 })
        .toDate();
      if (isLateCheckIn(checkInRecord.checkIn, shiftStartUtc, checkInRecord.graceMinutes)) {
        bumpLate();
      } else {
        bumpOnTime();
      }
    } else {
      bumpOnTime();
    }
    return true;
  };

  const bumpNotIn = (personId: string) => {
    if (isSiteSupervisorId(personId)) notInSiteSupervisors++;
    else notIn++;
  };

  for (const personId of guardIds) {
    const status = dailyStatusMap[personId];

    if (
      status === DailyAttendanceStatus.CMP_NOT_AVAILABLE ||
      status === DailyAttendanceStatus.HOLIDAY
    ) {
      continue;
    }

    if (status === DailyAttendanceStatus.LEAVE || onLeaveGuardIdSet.has(personId)) {
      continue;
    }

    if (status === DailyAttendanceStatus.ABSENT) {
      if (recordCheckInTiming(personId)) {
        continue;
      }
      bumpNotIn(personId);
      continue;
    }

    if (status === DailyAttendanceStatus.SCHEDULED) {
      if (recordCheckInTiming(personId)) {
        continue;
      }
      const scheduleShiftId = guardShiftMap[personId];
      const startTimeStr = scheduleShiftId ? shiftStartMap[scheduleShiftId] : undefined;
      if (startTimeStr) {
        const [hh, mm] = startTimeStr.split(":").map(Number);
        const shiftStartUtc = nowInZone
          .clone()
          .startOf("day")
          .set({ hour: hh, minute: mm, second: 0, millisecond: 0 })
          .toDate();
        if (nowUtc.toDate() >= shiftStartUtc) {
          bumpNotIn(personId);
        }
      } else {
        bumpNotIn(personId);
      }
      continue;
    }

    if (status === DailyAttendanceStatus.PRESENT) {
      if (recordCheckInTiming(personId)) {
        continue;
      }
      if (isSiteSupervisorId(personId)) onTimeSiteSupervisors++;
      else onTime++;
    }
  }

  let onLeave = 0;
  let onLeaveSiteSupervisors = 0;
  for (const leaveId of onLeaveGuardIdSet) {
    if (isSiteSupervisorId(leaveId)) onLeaveSiteSupervisors++;
    else onLeave++;
  }

  return {
    onTime,
    notIn,
    late,
    onLeave,
    onTimeSiteSupervisors,
    notInSiteSupervisors,
    lateSiteSupervisors,
    onLeaveSiteSupervisors,
    onDuty,
    pendingApprovals,
    pendingApprovalsSiteSupervisors,
    pendingLeaveRequests,
    pendingLeaveRequestsSiteSupervisors,
    pendingManualEntries,
    pendingManualEntriesSiteSupervisors,
    pendingPenaltyAttendanceApprovals,
    pendingPenaltyManualEntries,
    pendingProfileRequests,
    pendingEmployeeComplaints: pendingComplaintCounts.employee,
    pendingSiteComplaints: pendingComplaintCounts.site,
    pendingSiteManagementComplaints: pendingComplaintCounts.siteManagement,
    pendingSiteSupervisorComplaints: pendingComplaintCounts.siteSupervisor,
    pendingEmployeeSupportTickets: pendingSupportTicketCounts.employee,
    pendingSiteSupportTickets: pendingSupportTicketCounts.site,
    pendingSiteManagementSupportTickets: pendingSupportTicketCounts.siteManagement,
    pendingSiteSupervisorSupportTickets: pendingSupportTicketCounts.siteSupervisor,
    pendingAdminSupportTickets: pendingSupportTicketCounts.admin,
    pendingPenalties,
    pendingPenaltiesSiteSupervisors,
    pendingMissedSelfieActions,
    pendingAccountDeleteRequests,
    pendingAccountDeleteRequestsEmployee,
    pendingAccountDeleteRequestsSiteManagement,
    pendingAccountDeleteRequestsSiteSupervisor,
    pendingAccountDeleteRequestsCompanyRole,
    pendingAccountDeleteRequestsCompany,
    pendingAccountDeleteRequestsSubAdmin,
    pendingSiteManagementIncidentReports: pendingIncidentCounts.siteManagement,
    pendingSiteSupervisorIncidentReports: pendingIncidentCounts.siteSupervisor,
    pendingGuardIncidentReports: pendingIncidentCounts.guard,
    pendingSiteTasks: pendingTaskCounts.site,
    pendingEmployeeTasks: pendingTaskCounts.employee,
  };
};
