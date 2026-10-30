import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import {
  AttendanceApproval,
} from "../../models/attendanceApprovalModel";
import { User } from "../../models/userModel";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  AttendanceShiftHistoryEventType,
  UserType,
} from "../../utils/enum";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import {
  companyLocalDayBoundsFromInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";
import {
  isCompanySideAttendanceActor,
  isSiteSideAttendanceActor,
} from "../../utils/helper/attendancePermissionHelper";
import { isCheckInApprovalType } from "../../utils/helper/attendanceApprovalTypeHelper";
import { applyApprovalRequestAction } from "../../utils/helper/attendanceApprovalActionHelper";
import { buildAttendanceApprovalActionLockKey } from "../../utils/helper/attendanceRedisLockHelper";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import {
  enrichApprovalRowsWithRepeatFlags,
  enrichApprovalRowsWithScheduleTimes,
} from "../../utils/helper/attendanceApprovalListHelper";
import {
  attachApprovalStatusMeta,
  buildApprovalStatusAggregationStages,
  canCompanyActOnApproval,
  canSiteActOnApproval,
  hydrateApprovalActorStatuses,
  isAttendanceCompanyVisibleSiteStatus,
  isAttendanceSiteApprovalRequired,
  syncApprovalDocumentStatuses,
} from "../../utils/helper/attendanceApprovalStatusHelper";
import { buildApprovalActorUserLookupStages } from "../../utils/helper/approvalActorUserLookupHelper";
import { removePenaltyFromSalary } from "../../utils/helper/attendanceApprovalRejectionHelper";
import { clearDailyAttendanceRejectionAction, isDailyAttendanceRejectionLocked } from "../../utils/helper/dailyAttendanceApprovalActionHelper";
import {
  approveAttendanceAfterApprovalPenaltyRevoke,
  clearStaleRevokedApprovalPenaltyStamps,
  isApprovalDayFinalAttendanceAction,
} from "../../utils/helper/dayFinalActionHelper";
import {
  attachPreviousDayFinalPreviews,
  resolvePreviousDayFinalPreview,
  restorePreviousDayFinalAfterRevoke,
} from "../../utils/helper/dayFinalRestoreHelper";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import {
  buildShiftActionContext,
  listShiftActionHistory,
  listShiftActionHistoryGroupedByRequest,
  recordShiftActionHistory,
} from "../../utils/helper/attendanceShiftActionHistoryHelper";
import {
  updateDailyAttendanceForCheckIn,
  updateDailyAttendanceForCheckOut,
} from "../../utils/helper/dailyAttendanceHelper";
import {
  sendAttendanceApprovalGrantedNotification,
  sendAttendanceApprovalRejectedNotification,
  sendAttendanceApprovalRequestNotifications,
} from "../../utils/helper/notificationHelper";
import { resolveApprovalScheduleDayContext } from "../../utils/helper/attendanceGraceHelper";
import newPayrollController from "../payroll/newPayrollController";
import { UserPayload } from "../../utils/interface/user";

async function resolveApprovalDayContext(params: {
  schedulingId: mongoose.Types.ObjectId | string;
  companyId: mongoose.Types.ObjectId | string;
  companyTz: string;
  approvalType: AttendanceApprovalType | number;
  attendance?: { checkIn: Date; checkOut?: Date | null } | null;
  actualTime?: Date | null;
}) {
  const refInstant =
    params.attendance != null
      ? isCheckInApprovalType(params.approvalType)
        ? params.attendance.checkIn
        : params.attendance.checkOut ?? params.attendance.checkIn
      : params.actualTime;

  return resolveApprovalScheduleDayContext({
    schedulingId: params.schedulingId,
    companyId: params.companyId,
    companyTz: params.companyTz,
    referenceInstant: refInstant ?? new Date(0),
  });
}

const applySiteSideAttendanceApprovalScope = async (
  match: Record<string, unknown>,
  userType: UserType,
  userId: unknown,
  companyId: unknown
): Promise<boolean> => {
  if (userType === UserType.SITE_MANAGEMENT) {
    match.siteManagementId = new mongoose.Types.ObjectId(String(userId));
    return true;
  }
  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    if (assignedSiteIds.length === 0) return false;
    match.siteManagementId = { $in: assignedSiteIds };
    return true;
  }
  return true;
};

const assertSiteSupervisorOwnsApprovalSite = async (
  approvalSiteManagementId: mongoose.Types.ObjectId | string,
  userId: unknown,
  companyId: unknown
): Promise<boolean> => {
  const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
  return assignedSiteIds.some((id) => String(id) === String(approvalSiteManagementId));
};

const listAttendanceApprovals = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user as UserPayload;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const parseOptionalStatusQuery = (value: unknown): number | undefined => {
      if (value == null || String(value).trim() === "") return undefined;
      const parsed = parseInt(String(value), 10);
      return Number.isNaN(parsed) ? undefined : parsed;
    };

    const parseStatusListQuery = (value: unknown): number[] => {
      if (value == null || String(value).trim() === "") return [];
      return String(value)
        .split(",")
        .map((token) => token.trim())
        .filter(Boolean)
        .map((token) => parseInt(token, 10))
        .filter((n) => !Number.isNaN(n));
    };

    const statusTokens = parseStatusListQuery(req.query.status);
    const companyStatusTokens = parseStatusListQuery(req.query.companyStatus);
    const status =
      statusTokens.length === 1 ? statusTokens[0] : parseOptionalStatusQuery(req.query.status);
    const statusIn = statusTokens.length > 1 ? statusTokens : undefined;
    const siteStatusFilter = parseOptionalStatusQuery(req.query.siteStatus);
    const companyStatusFilter =
      companyStatusTokens.length === 1
        ? companyStatusTokens[0]
        : parseOptionalStatusQuery(req.query.companyStatus);
    const companyStatusIn = companyStatusTokens.length > 1 ? companyStatusTokens : undefined;
    const typeFilter = parseOptionalStatusQuery(req.query.type);
    const assigneeUserTypeFilter = parseOptionalStatusQuery(req.query.assigneeUserType);
    const search = (req.query.search as string)?.trim();
    const fromDate = (req.query.fromDate as string)?.trim();
    const toDate = (req.query.toDate as string)?.trim();

    const companyTz = await getCompanyAttendanceTimezone(String(companyId));

    const match: Record<string, unknown> = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    };

    if (
      typeFilter === AttendanceApprovalType.LATE_CHECK_IN ||
      typeFilter === AttendanceApprovalType.EARLY_CHECK_OUT
    ) {
      match.type = typeFilter;
    }

    const hasPenalty = req.query.hasPenalty === "true";
    if (hasPenalty) {
      // Penalties module: day-final actions — Absent, Half day, or Penalty
      match.rejectionActionType = {
        $in: [
          AttendanceRejectionActionType.FULL_DAY_ABSENT,
          AttendanceRejectionActionType.HALF_DAY_LEAVE,
          AttendanceRejectionActionType.PENALTY_DEDUCTION,
        ],
      };
      match.penaltyRevoked = { $ne: true };
    }

    if (userType === UserType.GUARD) {
      match.guardId = new mongoose.Types.ObjectId(String(userId));
    } else if (isSiteSideAttendanceActor(userType)) {
      const scoped = await applySiteSideAttendanceApprovalScope(match, userType, userId, companyId);
      if (!scoped) {
        return preparePaginationResponse(StatusCodes.OK, req, res, [], {
          total: 0,
          page,
          limit,
        });
      }
    }

    if (fromDate || toDate) {
      const zone = resolveAttendanceZone(companyTz);
      const createdAtFilter: Record<string, Date> = {};
      if (fromDate) {
        createdAtFilter.$gte = moment.tz(fromDate, "YYYY-MM-DD", zone).startOf("day").toDate();
      }
      if (toDate) {
        createdAtFilter.$lte = moment.tz(toDate, "YYYY-MM-DD", zone).endOf("day").toDate();
      }
      match.createdAt = createdAtFilter;
    }

    const statusFilterBy = isSiteSideAttendanceActor(userType) ? "site" : "company";
    const isCompanyListActor =
      userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE;

    const extraFilters: {
      siteStatus?: number;
      companyStatus?: number;
      companyStatusIn?: number[];
      siteStatusIn?: number[];
    } = {};

    // Company list: site-approved / escalated / site-rejected (company still finalizes).
    // Site PENDING stays hidden until site acts or escalates.
    if (isCompanyListActor) {
      if (siteStatusFilter != null) {
        const allowedSiteStatuses = [
          AttendanceApprovalStatus.APPROVED,
          AttendanceApprovalStatus.ESCALATED,
          AttendanceApprovalStatus.REJECTED,
        ];
        if (allowedSiteStatuses.includes(siteStatusFilter)) {
          extraFilters.siteStatus = siteStatusFilter;
        } else {
          extraFilters.siteStatus = -1;
        }
      } else {
        extraFilters.siteStatusIn = [
          AttendanceApprovalStatus.APPROVED,
          AttendanceApprovalStatus.ESCALATED,
          AttendanceApprovalStatus.REJECTED,
        ];
      }
    }

    if (isSiteSideAttendanceActor(userType)) {
      if (companyStatusIn?.length) {
        extraFilters.companyStatusIn = companyStatusIn;
      } else if (companyStatusFilter != null) {
        extraFilters.companyStatus = companyStatusFilter;
      }
    }

    // Site "pending" = actionable for site: site pending AND company still pending.
    // If company already approved/rejected, do not count/list as site pending.
    if (
      isSiteSideAttendanceActor(userType) &&
      status === AttendanceApprovalStatus.PENDING &&
      !statusIn?.length &&
      extraFilters.companyStatus == null &&
      !extraFilters.companyStatusIn?.length
    ) {
      extraFilters.companyStatus = AttendanceApprovalStatus.PENDING;
    }

    const extraFiltersArg =
      Object.keys(extraFilters).length > 0 ? extraFilters : undefined;

    const postStatusStages: mongoose.PipelineStage[] = [
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
    ];

    if (
      assigneeUserTypeFilter === UserType.GUARD ||
      assigneeUserTypeFilter === UserType.SITE_SUPERVISOR
    ) {
      postStatusStages.push({
        $match: { "guard.userType": assigneeUserTypeFilter },
      });
    }

    // Site Supervisor attendance skips site approval (company-only).
    postStatusStages.push(
      {
        $addFields: {
          siteStatus: {
            $cond: [
              {
                $and: [
                  { $eq: ["$guard.userType", UserType.SITE_SUPERVISOR] },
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
        statusIn?.length ? statusIn : status,
        statusFilterBy,
        extraFiltersArg
      )
    );

    if (search) {
      postStatusStages.push({
        $match: {
          $or: [
            { "guard.name": { $regex: search, $options: "i" } },
            { "guard.email": { $regex: search, $options: "i" } },
          ],
        },
      });
    }

    const listPipeline: mongoose.PipelineStage[] = [
      { $match: match },
      ...postStatusStages,
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit },
      ...buildApprovalActorUserLookupStages(),
      {
        $lookup: {
          from: "attendances",
          localField: "attendanceId",
          foreignField: "_id",
          as: "attendance",
        },
      },
      { $unwind: { path: "$attendance", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          attendanceId: 1,
          guardId: 1,
          siteManagementId: 1,
          companyId: 1,
          schedulingId: 1,
          type: 1,
          siteStatus: "$_siteStatus",
          companyStatus: "$_companyStatus",
          scheduledTime: 1,
          actualTime: 1,
          graceMinutes: 1,
          minutesDeviation: 1,
          siteApprovedBy: 1,
          siteApprovedAt: 1,
          companyApprovedBy: 1,
          companyApprovedAt: 1,
          rejectedBy: 1,
          rejectionReason: 1,
          rejectionActionType: 1,
          penaltyAmount: 1,
          penaltyRevoked: 1,
          rejectedAt: 1,
          createdAt: 1,
          siteApprovedByUser: 1,
          companyApprovedByUser: 1,
          rejectedByUser: 1,
          "guard.name": 1,
          "guard.email": 1,
          "guard.profileImage": 1,
          "guard.isActive": 1,
          "guard.isDeleted": 1,
          "guard.userType": 1,
          "attendance.checkIn": 1,
          "attendance.checkOut": 1,
          "attendance.selfieVerifications": 1,
          "attendance.checkOutSelfieVerifications": 1,
        },
      },
    ];

    const countPipeline: mongoose.PipelineStage[] = [
      { $match: match },
      ...postStatusStages,
      { $count: "total" },
    ];

    const [rows, countRows] = await Promise.all([
      AttendanceApproval.aggregate(listPipeline),
      AttendanceApproval.aggregate(countPipeline),
    ]);
    const total = countRows[0]?.total ?? 0;

    const companyIdStr = String(companyId);
    const withScheduleTimes = await enrichApprovalRowsWithScheduleTimes(rows, companyTz, companyIdStr);
    const enrichedRows = (await enrichApprovalRowsWithRepeatFlags(withScheduleTimes, companyTz, companyIdStr)).map(
      (row) => attachApprovalStatusMeta(row)
    );

    // Repair keep_previous restores that cleared Absent but never re-applied Half day / etc.
    const repairZone = resolveAttendanceZone(companyTz);
    await clearStaleRevokedApprovalPenaltyStamps({
      companyId: String(companyId),
      startOfDay: fromDate
        ? moment.tz(fromDate, "YYYY-MM-DD", repairZone).startOf("day").toDate()
        : undefined,
      endOfDay: toDate
        ? moment.tz(toDate, "YYYY-MM-DD", repairZone).endOf("day").toDate()
        : undefined,
    });

    // Mark which rejected rows own the active day-final stamp (only those can revoke).
    const approvalIds = enrichedRows.map((row) => row._id).filter(Boolean);
    const dayFinalApprovalIds = new Set<string>();
    if (approvalIds.length) {
      const stamped = await DailyAttendance.find({
        companyId,
        isDeleted: 0,
        dayFinalActionApprovalId: { $in: approvalIds },
      })
        .select("dayFinalActionApprovalId")
        .lean();
      for (const daily of stamped) {
        if (daily.dayFinalActionApprovalId) {
          dayFinalApprovalIds.add(String(daily.dayFinalActionApprovalId));
        }
      }
    }
    for (const row of enrichedRows) {
      row.isDayFinalAttendanceAction = dayFinalApprovalIds.has(String(row._id));
    }

    await attachPreviousDayFinalPreviews({
      rows: enrichedRows,
      companyId: companyIdStr,
      getGuardId: (row) => row.guardId?._id || row.guardId,
      getInstant: (row) =>
        row.actualTime || row.scheduledTime || row.rejectedAt || row.createdAt,
      getExclude: (row) => ({ approvalId: row._id }),
    });

    // Backfill legacy rows where company approved but attendance/payroll finalize never ran.
    await Promise.all(
      enrichedRows
        .filter((row) => row.companyStatus === AttendanceApprovalStatus.APPROVED)
        .map((row) => reconcileStuckApprovedApproval(row._id))
    );

    return preparePaginationResponse(StatusCodes.OK, req, res, enrichedRows, {
      total,
      page,
      limit,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const getAttendanceApprovalDetail = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user as UserPayload;
    const approvalRequestId = req.query.approvalRequestId as string;

    if (!approvalRequestId || !mongoose.Types.ObjectId.isValid(approvalRequestId)) {
      return prepareErrorResponse(req, res, "attendance.Invalid_approval_request_id", StatusCodes.BAD_REQUEST);
    }

    const match: Record<string, unknown> = {
      _id: new mongoose.Types.ObjectId(approvalRequestId),
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    };
    if (userType === UserType.GUARD) {
      match.guardId = new mongoose.Types.ObjectId(String(userId));
    } else if (isSiteSideAttendanceActor(userType)) {
      const scoped = await applySiteSideAttendanceApprovalScope(match, userType, userId, companyId);
      if (!scoped) {
        return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
      }
    }

    const [approval] = await AttendanceApproval.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
      ...buildApprovalActorUserLookupStages(),
      {
        $lookup: {
          from: "attendances",
          localField: "attendanceId",
          foreignField: "_id",
          as: "attendance",
        },
      },
      { $unwind: { path: "$attendance", preserveNullAndEmptyArrays: true } },
      {
        $addFields: {
          siteStatus: {
            $cond: [
              {
                $and: [
                  { $eq: ["$guard.userType", UserType.SITE_SUPERVISOR] },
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
      {
        $project: {
          _id: 1,
          attendanceId: 1,
          guardId: 1,
          siteManagementId: 1,
          schedulingId: 1,
          companyId: 1,
          type: 1,
          siteStatus: 1,
          companyStatus: 1,
          scheduledTime: 1,
          actualTime: 1,
          graceMinutes: 1,
          minutesDeviation: 1,
          siteApprovedBy: 1,
          siteApprovedAt: 1,
          companyApprovedBy: 1,
          companyApprovedAt: 1,
          rejectedBy: 1,
          rejectionReason: 1,
          rejectionActionType: 1,
          penaltyAmount: 1,
          rejectedAt: 1,
          createdAt: 1,
          siteApprovedByUser: 1,
          companyApprovedByUser: 1,
          rejectedByUser: 1,
          "guard.name": 1,
          "guard.email": 1,
          "guard.profileImage": 1,
          "guard.isActive": 1,
          "guard.isDeleted": 1,
          "guard.userType": 1,
          "attendance.checkIn": 1,
          "attendance.checkOut": 1,
          "attendance.selfieVerifications": 1,
          "attendance.checkOutSelfieVerifications": 1,
        },
      },
    ]);

    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    // Same legacy backfill as list — see reconcileStuckApprovedApproval.
    await reconcileStuckApprovedApproval(approval._id);

    const companyTz = await getCompanyAttendanceTimezone(String(companyId));
    const { startOfDay, endOfDay, shiftWindow } = await resolveApprovalDayContext({
      schedulingId: approval.schedulingId,
      companyId: approval.companyId ?? companyId,
      companyTz,
      approvalType: approval.type,
      actualTime: approval.actualTime,
    });

    const approvalDoc = await AttendanceApproval.findOne({ _id: approval._id, isDeleted: 0 });
    const shiftContext = approvalDoc
      ? await buildShiftActionContext(approvalDoc, startOfDay, endOfDay, {
          guardName: approval.guard?.name,
          shiftWindow,
        })
      : null;

    const historyCompanyId = approvalDoc?.companyId ?? approval.companyId ?? companyId;

    const [requestActionHistory, shiftActionHistoryByRequest] = await Promise.all([
      listShiftActionHistory({
        guardId: approval.guardId,
        schedulingId: approval.schedulingId,
        companyId: historyCompanyId,
        shiftDate: startOfDay,
        endOfDay,
        shiftWindow,
        approvalRequestId: approvalRequestId,
        fullTimeline: true,
      }),
      listShiftActionHistoryGroupedByRequest({
        guardId: approval.guardId,
        schedulingId: approval.schedulingId,
        companyId: historyCompanyId,
        shiftDate: startOfDay,
        endOfDay,
        shiftWindow,
      }),
    ]);

    const [enrichedApproval] = approvalDoc
      ? await enrichApprovalRowsWithRepeatFlags(
          await enrichApprovalRowsWithScheduleTimes(
            [
              {
                ...approvalDoc.toObject(),
                guard: approval.guard,
                attendance: approval.attendance,
                // Preserve actor lookups from the aggregate (toObject() alone drops them).
                siteApprovedByUser: approval.siteApprovedByUser ?? null,
                companyApprovedByUser: approval.companyApprovedByUser ?? null,
                rejectedByUser: approval.rejectedByUser ?? null,
              },
            ],
            companyTz,
            approval.companyId ?? companyId
          ),
          companyTz,
          approval.companyId ?? companyId
        )
      : [{ ...approval, sameShiftRequestSequence: 1, isRepeatCheckIn: false, isRepeatCheckOut: false }];

    const approvalWithStatus = attachApprovalStatusMeta(enrichedApproval);
    const isDayFinalAttendanceAction = await isApprovalDayFinalAttendanceAction(approval._id);
    let previousPreview = {
      hasPreviousDayFinalAction: false,
      previousDayFinalActionLabel: null as string | null,
      previousDayFinalRejectionActionType: null as number | null,
      previousDayFinalPenaltyAmount: null as number | null,
      previousDayFinalSource: null as string | null,
    };
    if (isDayFinalAttendanceAction) {
      const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
        approval.companyId ?? companyId,
        approval.actualTime || approval.scheduledTime || approval.rejectedAt || approval.createdAt
      );
      previousPreview = await resolvePreviousDayFinalPreview({
        guardId: approval.guardId,
        companyId: approval.companyId ?? companyId,
        startOfDay,
        endOfDay,
        exclude: { approvalId: approval._id },
      });
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_detail_fetched", {
      ...approvalWithStatus,
      isDayFinalAttendanceAction,
      ...previousPreview,
      shiftContext,
      requestActionHistory,
      shiftActionHistoryByRequest,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const finalizeApprovedRequest = async (
  approval: mongoose.HydratedDocument<any>,
  attendance: mongoose.HydratedDocument<any>,
  historyContext?: {
    previousRejectionActionType?: number | null;
    previousPenaltyAmount?: number | null;
  }
) => {
  const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
  const refInstant = isCheckInApprovalType(approval.type)
    ? attendance.checkIn
    : attendance.checkOut ?? attendance.checkIn;
  const { startOfDay, endOfDay } = await resolveApprovalDayContext({
    schedulingId: approval.schedulingId,
    companyId: approval.companyId,
    companyTz,
    approvalType: approval.type,
    attendance,
  });

  const previousCompanyStatus = approval.companyStatus ?? AttendanceApprovalStatus.PENDING;
  await approval.save();

  const performedBy = approval.companyApprovedBy ?? approval.siteApprovedBy;
  if (performedBy) {
    await recordShiftActionHistory({
      companyId: approval.companyId,
      guardId: approval.guardId,
      siteManagementId: approval.siteManagementId,
      schedulingId: approval.schedulingId,
      shiftDate: startOfDay,
      approvalRequestId: approval._id,
      eventType: AttendanceShiftHistoryEventType.APPROVED,
      previousStatus: previousCompanyStatus,
      newStatus: AttendanceApprovalStatus.APPROVED,
      previousRejectionActionType: historyContext?.previousRejectionActionType ?? null,
      previousPenaltyAmount: historyContext?.previousPenaltyAmount ?? null,
      performedBy,
    });
  }

  if (isCheckInApprovalType(approval.type)) {
    attendance.checkInApprovalStatus = AttendanceApprovalStatus.APPROVED;
  } else {
    attendance.checkOutApprovalStatus = AttendanceApprovalStatus.APPROVED;
  }
  await attendance.save();

  const rejectionLocked = await isDailyAttendanceRejectionLocked({
    guardId: approval.guardId,
    companyId: approval.companyId,
    startOfDay,
    endOfDay,
  });
  if (rejectionLocked) {
    return;
  }

  if (isCheckInApprovalType(approval.type)) {
    await updateDailyAttendanceForCheckIn(
      approval.guardId.toString(),
      approval.schedulingId.toString(),
      approval.companyId,
      attendance._id,
      startOfDay,
      endOfDay
    );
  } else {
    await updateDailyAttendanceForCheckOut(attendance._id, startOfDay, endOfDay);
  }

  await newPayrollController.updateSalaryForAttendance(attendance);
};

/** Backfill attendance/payroll when company already approved but finalize never ran. */
const reconcileStuckApprovedApproval = async (
  approvalId: mongoose.Types.ObjectId | string
): Promise<void> => {
  const approval = await AttendanceApproval.findOne({
    _id: approvalId,
    isDeleted: 0,
  });
  if (!approval) return;

  const meta = hydrateApprovalActorStatuses(approval);
  syncApprovalDocumentStatuses(approval);
  if (meta.companyStatus !== AttendanceApprovalStatus.APPROVED) {
    if (approval.isModified()) {
      await approval.save();
    }
    return;
  }

  const attendance = await Attendance.findOne({
    _id: approval.attendanceId,
    isDeleted: 0,
  });
  if (!attendance) return;

  const sessionStatus = isCheckInApprovalType(approval.type)
    ? attendance.checkInApprovalStatus
    : attendance.checkOutApprovalStatus;

  if (sessionStatus === AttendanceApprovalStatus.APPROVED) {
    if (approval.isModified()) {
      await approval.save();
    }
    return;
  }

  if (sessionStatus == null || sessionStatus === AttendanceApprovalStatus.PENDING) {
    await finalizeApprovedRequest(approval, attendance);
  }
};

const clearApprovalRejectionFields = async (
  approval: mongoose.HydratedDocument<any>,
  refDate: Date
) => {
  const penaltyAmount = Number(approval.penaltyAmount ?? 0);
  if (penaltyAmount > 0) {
    await removePenaltyFromSalary(approval.guardId, approval.companyId, refDate, penaltyAmount);
  }
  approval.rejectionActionType = null;
  approval.penaltyAmount = null;
  approval.rejectionReason = null;
  approval.rejectedBy = null;
  approval.rejectedAt = null;
};

const approveAttendanceApproval = async (req: Request, res: Response) => {
  const { approvalRequestId } = req.body;
  const lock = await acquireLock(buildAttendanceApprovalActionLockKey(String(approvalRequestId ?? "")));
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: approverId } = req.user as UserPayload;

    if (![UserType.SITE_SUPERVISOR, UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const approval = await AttendanceApproval.findOne({
      _id: approvalRequestId,
      companyId,
      isDeleted: 0,
    });

    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    const guardUser = await User.findOne({
      _id: approval.guardId,
      isDeleted: 0,
      isActive: 1,
    });
    if (!guardUser) {
      return prepareErrorResponse(req, res, "attendance.Employee_inactive_or_deleted", StatusCodes.BAD_REQUEST);
    }

    if (
      userType === UserType.SITE_SUPERVISOR &&
      !(await assertSiteSupervisorOwnsApprovalSite(approval.siteManagementId, approverId, companyId))
    ) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    if (
      userType === UserType.SITE_SUPERVISOR &&
      !isAttendanceSiteApprovalRequired(guardUser.userType)
    ) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Site_approval_not_required",
        StatusCodes.FORBIDDEN
      );
    }

    const actorMeta = hydrateApprovalActorStatuses(approval);
    if (userType === UserType.SITE_SUPERVISOR && !canSiteActOnApproval(actorMeta)) {
      if (actorMeta.siteStatus === AttendanceApprovalStatus.ESCALATED) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Approval_escalated_to_company",
          StatusCodes.BAD_REQUEST
        );
      }
      // Distinguish company lock vs site already acted (e.g. another supervisor approved).
      if (actorMeta.companyStatus !== AttendanceApprovalStatus.PENDING) {
        return prepareErrorResponse(req, res, "attendance.Site_approval_locked", StatusCodes.FORBIDDEN);
      }
      return prepareErrorResponse(
        req,
        res,
        "attendance.Site_approval_already_acted",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }
    if (isCompanySideAttendanceActor(userType) && !canCompanyActOnApproval(actorMeta)) {
      if (
        actorMeta.companyStatus === AttendanceApprovalStatus.PENDING &&
        !isAttendanceCompanyVisibleSiteStatus(actorMeta.siteStatus)
      ) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Site_approval_required",
          StatusCodes.BAD_REQUEST
        );
      }
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const now = moment.utc().toDate();
    const approverObjectId = new mongoose.Types.ObjectId(String(approverId));
    const previousCompanyStatus = actorMeta.companyStatus;

    if (userType === UserType.SITE_SUPERVISOR) {
      approval.siteStatus = AttendanceApprovalStatus.APPROVED;
      approval.siteApprovedBy = approverObjectId;
      approval.siteApprovedAt = now;
      syncApprovalDocumentStatuses(approval);
      await approval.save();

      const attendance = await Attendance.findOne({
        _id: approval.attendanceId,
        isDeleted: 0,
      });
      if (attendance) {
        const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
        const { startOfDay } = await resolveApprovalDayContext({
          schedulingId: approval.schedulingId,
          companyId: approval.companyId,
          companyTz,
          approvalType: approval.type,
          attendance,
        });

        await recordShiftActionHistory({
          companyId: approval.companyId,
          guardId: approval.guardId,
          siteManagementId: approval.siteManagementId,
          schedulingId: approval.schedulingId,
          shiftDate: startOfDay,
          approvalRequestId: approval._id,
          eventType: AttendanceShiftHistoryEventType.APPROVED,
          previousStatus: AttendanceApprovalStatus.PENDING,
          newStatus: AttendanceApprovalStatus.APPROVED,
          performedBy: approverObjectId,
          performedAt: now,
        });
      }

      try {
        await sendAttendanceApprovalRequestNotifications({
          guardId: approval.guardId,
          siteId: approval.siteManagementId,
          companyId: approval.companyId,
          senderId: approverObjectId,
          attendanceId: approval.attendanceId,
          schedulingId: approval.schedulingId,
          approvalType: approval.type as AttendanceApprovalType,
          skipSiteRecipients: true,
          message: `${guardUser.name || "An employee"} attendance request was approved by site supervisor and needs company review.`,
        });
      } catch (notifyError) {
        console.error("Failed to notify company after site attendance approval:", notifyError);
      }

      return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_step_recorded", {
        approval: attachApprovalStatusMeta(approval.toObject()),
      });
    }

    // Heal legacy Site Supervisor rows that still show site pending.
    if (
      !isAttendanceSiteApprovalRequired(guardUser.userType) &&
      approval.siteStatus === AttendanceApprovalStatus.PENDING
    ) {
      approval.siteStatus = AttendanceApprovalStatus.APPROVED;
    }

    approval.companyStatus = AttendanceApprovalStatus.APPROVED;
    approval.companyApprovedBy = approverObjectId;
    approval.companyApprovedAt = now;
    syncApprovalDocumentStatuses(approval);
    await approval.save();

    const attendance = await Attendance.findOne({
      _id: approval.attendanceId,
      isDeleted: 0,
    });
    if (!attendance) {
      return prepareErrorResponse(req, res, "attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }

    const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
    const refInstant = isCheckInApprovalType(approval.type)
      ? attendance.checkIn
      : attendance.checkOut ?? attendance.checkIn;
    const { startOfDay, endOfDay } = await resolveApprovalDayContext({
      schedulingId: approval.schedulingId,
      companyId: approval.companyId,
      companyTz,
      approvalType: approval.type,
      attendance,
    });

    if (previousCompanyStatus === AttendanceApprovalStatus.REJECTED || actorMeta.siteStatus === AttendanceApprovalStatus.REJECTED) {
      const historyContext =
        actorMeta.siteStatus === AttendanceApprovalStatus.REJECTED
          ? {
              previousRejectionActionType: approval.rejectionActionType ?? null,
              previousPenaltyAmount: approval.penaltyAmount ?? null,
            }
          : undefined;

      await clearApprovalRejectionFields(approval, refInstant);
      const rejectionLocked = await isDailyAttendanceRejectionLocked({
        guardId: approval.guardId,
        companyId: approval.companyId,
        startOfDay,
        endOfDay,
      });
      if (!rejectionLocked) {
        await clearDailyAttendanceRejectionAction({
          guardId: approval.guardId,
          companyId: approval.companyId,
          startOfDay,
          endOfDay,
        });
      }

      await finalizeApprovedRequest(approval, attendance, historyContext);
    } else {
      await finalizeApprovedRequest(approval, attendance);
    }

    await sendAttendanceApprovalGrantedNotification({
      guardId: String(approval.guardId),
      senderId: String(approverId),
      attendanceId: String(attendance._id),
      schedulingId: String(approval.schedulingId),
      approvalType: approval.type,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_granted", {
      approval: attachApprovalStatusMeta(approval.toObject()),
      attendance,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(lock);
  }
};

/** Reject a single approval request (daily attendance side effects are shift-day scoped). */
const rejectAttendanceApproval = async (req: Request, res: Response) => {
  const { approvalRequestId } = req.body;
  const lock = await acquireLock(buildAttendanceApprovalActionLockKey(String(approvalRequestId ?? "")));
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: approverId } = req.user as UserPayload;
    const {
      rejectionReason,
      rejectionActionType,
      penaltyAmount,
      penaltyOptionId,
    } = req.body;

    if (![UserType.SITE_SUPERVISOR, UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const approval = await AttendanceApproval.findOne({
      _id: approvalRequestId,
      companyId,
      isDeleted: 0,
    });

    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    const guardUser = await User.findOne({
      _id: approval.guardId,
      isDeleted: 0,
      isActive: 1,
    });
    if (!guardUser) {
      return prepareErrorResponse(req, res, "attendance.Employee_inactive_or_deleted", StatusCodes.BAD_REQUEST);
    }

    if (
      userType === UserType.SITE_SUPERVISOR &&
      !(await assertSiteSupervisorOwnsApprovalSite(approval.siteManagementId, approverId, companyId))
    ) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    if (
      userType === UserType.SITE_SUPERVISOR &&
      !isAttendanceSiteApprovalRequired(guardUser.userType)
    ) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Site_approval_not_required",
        StatusCodes.FORBIDDEN
      );
    }

    const actorMeta = hydrateApprovalActorStatuses(approval);
    if (userType === UserType.SITE_SUPERVISOR && !canSiteActOnApproval(actorMeta)) {
      if (actorMeta.siteStatus === AttendanceApprovalStatus.ESCALATED) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Approval_escalated_to_company",
          StatusCodes.BAD_REQUEST
        );
      }
      // Distinguish company lock vs site already acted (e.g. another supervisor approved).
      if (actorMeta.companyStatus !== AttendanceApprovalStatus.PENDING) {
        return prepareErrorResponse(req, res, "attendance.Site_approval_locked", StatusCodes.FORBIDDEN);
      }
      return prepareErrorResponse(
        req,
        res,
        "attendance.Site_approval_already_acted",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }
    if (isCompanySideAttendanceActor(userType) && !canCompanyActOnApproval(actorMeta)) {
      if (
        actorMeta.companyStatus === AttendanceApprovalStatus.PENDING &&
        !isAttendanceCompanyVisibleSiteStatus(actorMeta.siteStatus)
      ) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Site_approval_required",
          StatusCodes.BAD_REQUEST
        );
      }
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const attendance = await Attendance.findOne({
      _id: approval.attendanceId,
      isDeleted: 0,
    });
    if (!attendance) {
      return prepareErrorResponse(req, res, "attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }

    const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
    const refInstant = isCheckInApprovalType(approval.type)
      ? attendance.checkIn
      : attendance.checkOut ?? attendance.checkIn;
    const { startOfDay, endOfDay, shiftWindow } = await resolveApprovalDayContext({
      schedulingId: approval.schedulingId,
      companyId: approval.companyId,
      companyTz,
      approvalType: approval.type,
      attendance,
    });
    const actionType = Number(rejectionActionType) as AttendanceRejectionActionType;
    const approverObjectId = new mongoose.Types.ObjectId(String(approverId));
    const rejectionInput = {
      actionType,
      penaltyAmount:
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
          ? Number(penaltyAmount)
          : undefined,
      penaltyOptionId:
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION && penaltyOptionId
          ? String(penaltyOptionId)
          : null,
    };

    if (userType === UserType.SITE_SUPERVISOR) {
      // Site rejection is a recommendation: company stays pending and can confirm/override.
      approval.siteStatus = AttendanceApprovalStatus.REJECTED;
      approval.siteApprovedBy = null;
      approval.siteApprovedAt = null;
      approval.companyStatus = AttendanceApprovalStatus.PENDING;
      approval.companyApprovedBy = null;
      approval.companyApprovedAt = null;
      approval.rejectedBy = approverObjectId;
      approval.rejectedAt = moment.utc().toDate();
      approval.rejectionReason = rejectionReason.trim();
      approval.rejectionActionType = actionType;
      approval.penaltyAmount =
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
          ? Number(penaltyAmount) > 0
            ? Number(penaltyAmount)
            : null
          : null;
      approval.penaltyOptionId =
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION &&
        penaltyOptionId &&
        mongoose.Types.ObjectId.isValid(String(penaltyOptionId))
          ? new mongoose.Types.ObjectId(String(penaltyOptionId))
          : null;
      syncApprovalDocumentStatuses(approval);
      await approval.save();

      const result = await applyApprovalRequestAction({
        triggerApproval: approval,
        approverId: approverObjectId,
        rejectionReason,
        input: rejectionInput,
        startOfDay,
        endOfDay,
        refDate: refInstant,
        shiftWindow,
      });

      try {
        await sendAttendanceApprovalRequestNotifications({
          guardId: approval.guardId,
          siteId: approval.siteManagementId,
          companyId: approval.companyId,
          senderId: approverObjectId,
          attendanceId: approval.attendanceId,
          schedulingId: approval.schedulingId,
          approvalType: approval.type as AttendanceApprovalType,
          skipSiteRecipients: true,
          message: `${guardUser.name || "An employee"} attendance request was rejected by site supervisor and needs company review.`,
        });
      } catch (notifyError) {
        console.error("Failed to notify company after site attendance rejection:", notifyError);
      }

      return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_rejected", {
        updatedApprovals: result.updatedApprovals.map((item) =>
          attachApprovalStatusMeta(item.toObject())
        ),
        dailyAttendance: result.dailyAttendance,
        salary: result.salary,
      });
    }

    if (
      !isAttendanceSiteApprovalRequired(guardUser.userType) &&
      approval.siteStatus === AttendanceApprovalStatus.PENDING
    ) {
      approval.siteStatus = AttendanceApprovalStatus.APPROVED;
    }

    approval.companyStatus = AttendanceApprovalStatus.REJECTED;
    approval.companyApprovedBy = null;
    approval.companyApprovedAt = null;
    syncApprovalDocumentStatuses(approval);
    await approval.save();

    const result = await applyApprovalRequestAction({
      triggerApproval: approval,
      approverId: approverObjectId,
      rejectionReason,
      input: rejectionInput,
      startOfDay,
      endOfDay,
      refDate: refInstant,
      shiftWindow,
    });

    await sendAttendanceApprovalRejectedNotification({
      guardId: approval.guardId,
      senderId: approverObjectId,
      attendanceId: approval.attendanceId,
      schedulingId: approval.schedulingId,
      approvalType: approval.type as AttendanceApprovalType,
      rejectionReason: rejectionReason.trim(),
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_rejected", {
      updatedApprovals: result.updatedApprovals.map((item) =>
        attachApprovalStatusMeta(item.toObject())
      ),
      dailyAttendance: result.dailyAttendance,
      salary: result.salary,
    });
  } catch (error: any) {
    const messageKey = error?.message?.startsWith("attendance.")
      ? error.message
      : error?.message || "error.internal_server_error";
    return prepareErrorResponse(
      req,
      res,
      messageKey,
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLock(lock);
  }
};

const revokeAttendanceApprovalPenalty = async (req: Request, res: Response) => {
  try {
    const { approvalRequestId, revokeReason, attendanceAction } = req.body as {
      approvalRequestId?: string;
      revokeReason?: string | null;
      attendanceAction?: "approve" | "keep_previous" | null;
    };
    const companyId = await getCompanyId(req);
    const { userType, _id: actorId } = req.user as UserPayload;

    if (![UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    if (!approvalRequestId || !mongoose.Types.ObjectId.isValid(approvalRequestId)) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.BAD_REQUEST);
    }

    const approval = await AttendanceApproval.findOne({
      _id: approvalRequestId,
      companyId,
      isDeleted: 0,
    });
    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    const actorMeta = hydrateApprovalActorStatuses(approval);
    if (actorMeta.companyStatus !== AttendanceApprovalStatus.REJECTED) {
      return prepareErrorResponse(req, res, "penalty.only_rejected_penalty_can_revoke", StatusCodes.BAD_REQUEST);
    }
    const rejectionType = Number(approval.rejectionActionType);
    const revocableRejectionTypes = [
      AttendanceRejectionActionType.PENALTY_DEDUCTION,
      AttendanceRejectionActionType.HALF_DAY_LEAVE,
      AttendanceRejectionActionType.FULL_DAY_ABSENT,
    ];
    if (!revocableRejectionTypes.includes(rejectionType)) {
      return prepareErrorResponse(req, res, "penalty.only_penalty_rejection_can_revoke", StatusCodes.BAD_REQUEST);
    }

    const penaltyAmount = Number(approval.penaltyAmount ?? 0);

    const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
      approval.companyId,
      approval.actualTime || approval.scheduledTime
    );

    // Already revoked — finish keep_previous restore if prior action never came back.
    if (approval.penaltyRevoked) {
      const wantsPrevious =
        attendanceAction === "keep_previous" ||
        approval.revokeAttendanceAction === "keep_previous" ||
        (approval.revokeAttendanceAction == null && attendanceAction !== "approve");

      if (wantsPrevious) {
        await approveAttendanceAfterApprovalPenaltyRevoke({
          approvalId: approval._id,
          performedBy: actorId,
        });
        const restored = await restorePreviousDayFinalAfterRevoke({
          guardId: approval.guardId,
          companyId: approval.companyId,
          startOfDay,
          endOfDay,
          exclude: { approvalId: approval._id },
          actorId,
          actorUserType: userType,
        });
        if (restored) {
          if (approval.revokeAttendanceAction == null) {
            approval.revokeAttendanceAction = "keep_previous";
            await approval.save();
          }
          return prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "penalty.revoked",
            attachApprovalStatusMeta(approval.toObject())
          );
        }
      }

      const cleared = await approveAttendanceAfterApprovalPenaltyRevoke({
        approvalId: approval._id,
        performedBy: actorId,
      });
      if (cleared) {
        return prepareSuccessResponse(
          StatusCodes.OK,
          req,
          res,
          "penalty.revoked",
          attachApprovalStatusMeta(approval.toObject())
        );
      }
      return prepareErrorResponse(req, res, "penalty.already_revoked", StatusCodes.BAD_REQUEST);
    }

    // Only the approval that owns the current day-final stamp can be revoked.
    const isActiveDayFinal = await isApprovalDayFinalAttendanceAction(approval._id);
    if (!isActiveDayFinal) {
      return prepareErrorResponse(
        req,
        res,
        "penalty.only_active_day_final_can_revoke",
        StatusCodes.BAD_REQUEST
      );
    }

    if (!attendanceAction) {
      return prepareErrorResponse(
        req,
        res,
        "penalty.attendance_action_required",
        StatusCodes.BAD_REQUEST
      );
    }

    if (penaltyAmount > 0) {
      try {
        await removePenaltyFromSalary(
          approval.guardId,
          approval.companyId,
          startOfDay,
          penaltyAmount
        );
      } catch (error: any) {
        const msg = error?.message || "penalty.cannot_revoke_released_salary";
        return prepareErrorResponse(
          req,
          res,
          msg.startsWith("attendance.") || msg.startsWith("penalty.")
            ? msg
            : "penalty.cannot_revoke_released_salary",
          StatusCodes.BAD_REQUEST
        );
      }
    }

    // Clear this approval's day-final stamp (Absent / Half day / Penalty badge).
    await approveAttendanceAfterApprovalPenaltyRevoke({
      approvalId: approval._id,
      performedBy: actorId,
    });

    approval.penaltyRevoked = true;
    approval.penaltyRevokedBy = new mongoose.Types.ObjectId(String(actorId));
    approval.penaltyRevokedAt = new Date();
    approval.penaltyRevokeReason = revokeReason?.trim() || null;
    approval.revokeAttendanceAction = attendanceAction;
    await approval.save();

    const revokeFollowUp =
      attendanceAction === "keep_previous"
        ? "Previous day action restored"
        : "Attendance approved after revoke";
    const revokeRemark = [revokeReason?.trim() || null, revokeFollowUp]
      .filter(Boolean)
      .join(" · ");

    await recordShiftActionHistory({
      companyId: approval.companyId,
      guardId: approval.guardId,
      siteManagementId: approval.siteManagementId,
      schedulingId: approval.schedulingId,
      shiftDate: startOfDay,
      approvalRequestId: approval._id,
      eventType: AttendanceShiftHistoryEventType.ACTION_REVOKED,
      previousStatus: AttendanceApprovalStatus.REJECTED,
      newStatus: null,
      previousRejectionActionType: rejectionType,
      newRejectionActionType: null,
      previousPenaltyAmount: approval.penaltyAmount ?? null,
      newPenaltyAmount: null,
      remark: revokeRemark,
      performedBy: actorId,
      performedAt: approval.penaltyRevokedAt,
    });

    // Re-apply the previous same-day day-final from any connected module.
    if (attendanceAction === "keep_previous") {
      await restorePreviousDayFinalAfterRevoke({
        guardId: approval.guardId,
        companyId: approval.companyId,
        startOfDay,
        endOfDay,
        exclude: { approvalId: approval._id },
        actorId,
        actorUserType: userType,
      });
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "penalty.revoked",
      attachApprovalStatusMeta(approval.toObject())
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  listAttendanceApprovals,
  getAttendanceApprovalDetail,
  approveAttendanceApproval,
  rejectAttendanceApproval,
  revokeAttendanceApprovalPenalty,
};
