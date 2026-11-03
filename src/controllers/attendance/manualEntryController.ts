import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { ManualEntryRequest } from "../../models/manualEntryRequestModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { Shifting } from "../../models/shiftingModel";
import { User } from "../../models/userModel";
import {
  ManualEntryActionType,
  ManualEntryRequestStatus,
  ManualEntrySource,
  UserType,
} from "../../utils/enum";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import {
  applyManualEntryAction,
  applyManualAttendanceTimesOnly,
  cancelSitePendingManualEntryRequest,
  finalizeApprovedAttendanceDeleteRequest,
  finalizeApprovedAttendanceEditRequest,
  revertManualEntryRequestEffects,
  resolveAppliedManualEntryFields,
  createManualEntryRequestRecord,
  revokeAppliedManualEntryPenalty,
  softDeleteAttendanceRecord,
  submitSiteAttendanceDeleteRequest,
  submitSiteAttendanceEditRequest,
} from "../../utils/helper/manualEntryActionHelper";
import { UserPayload } from "../../utils/interface/user";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import {
  buildManualAttendanceCreateLockKey,
  buildManualEntryApproveLockKey,
  buildManualEntryCancelLockKey,
  buildManualEntryDeleteLockKey,
  buildManualEntryRejectLockKey,
  buildManualAttendanceUpdateLockKey,
} from "../../utils/helper/attendanceRedisLockHelper";
import { Attendance } from "../../models/attendanceModel";
import { buildManualEntryShiftContext, buildManualEntryShiftContextForDay } from "../../utils/helper/manualEntryShiftContextHelper";
import { attachPreviousDayFinalPreviews } from "../../utils/helper/dayFinalRestoreHelper";
import { buildManualEntryActorUserLookupStages } from "../../utils/helper/approvalActorUserLookupHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import {
  sendManualEntryApprovedNotification,
  sendManualEntryRejectedNotification,
  sendManualEntryRequestNotification,
} from "../../utils/helper/notificationHelper";

const buildLockKey = (guardId: string, schedulingId: string, date: string) =>
  buildManualAttendanceCreateLockKey(guardId, schedulingId, moment(date).format("YYYY-MM-DD"));

const acquireManualEntryDayLock = async (
  guardId: string,
  schedulingId: string,
  date: Date | string
) => acquireLock(buildLockKey(String(guardId), String(schedulingId), moment(date).format("YYYY-MM-DD")));

const releaseLocks = async (...locks: Array<unknown | null>) => {
  for (const lock of locks) {
    if (lock) {
      await releaseLock(lock);
    }
  }
};

async function resolveSchedulingContext(
  schedulingId: string,
  guardId: string,
  companyId: string
) {
  const scheduling = await Scheduling.findOne({
    _id: schedulingId,
    assigneeId: guardId,
    companyId,
    isDeleted: 0,
  });

  if (!scheduling) {
    return null;
  }

  return scheduling;
}

/** Site Supervisor may only file Manual Entry for Employees (Guards)—never self or another SS. */
async function assertSiteSupervisorManualEntrySubjectIsGuard(params: {
  actorUserType: number;
  subjectUserId: string;
  companyId: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (params.actorUserType !== UserType.SITE_SUPERVISOR) {
    return { ok: true };
  }

  if (!mongoose.Types.ObjectId.isValid(String(params.subjectUserId ?? ""))) {
    return { ok: false, message: "attendance.Manual_entry_site_supervisor_guard_only" };
  }

  const subject = await User.findOne({
    _id: params.subjectUserId,
    companyId: params.companyId,
    isDeleted: 0,
  })
    .select("_id userType")
    .lean();

  if (!subject || Number(subject.userType) !== UserType.GUARD) {
    return { ok: false, message: "attendance.Manual_entry_site_supervisor_guard_only" };
  }

  return { ok: true };
}

function resolveSchedulingSiteManagementId(siteManagementId: unknown): string {
  if (siteManagementId == null || siteManagementId === "") {
    return "";
  }

  if (typeof siteManagementId === "object") {
    if ("_id" in siteManagementId && (siteManagementId as { _id: unknown })._id != null) {
      const nestedId = String((siteManagementId as { _id: unknown })._id).trim();
      return mongoose.Types.ObjectId.isValid(nestedId) ? nestedId : "";
    }

    const objectIdValue = String(siteManagementId).trim();
    return mongoose.Types.ObjectId.isValid(objectIdValue) ? objectIdValue : "";
  }

  const stringValue = String(siteManagementId).trim();
  return mongoose.Types.ObjectId.isValid(stringValue) ? stringValue : "";
}

async function applySiteSideManualEntryScope(
  match: Record<string, unknown>,
  userType: UserType,
  userId: unknown,
  companyId: unknown
): Promise<boolean> {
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
}

async function assertSiteActorOwnsSiteManagementId(
  userType: UserType,
  userId: unknown,
  companyId: unknown,
  siteManagementId: unknown
): Promise<boolean> {
  const resolvedSiteManagementId = resolveSchedulingSiteManagementId(siteManagementId);
  if (!resolvedSiteManagementId) return false;

  if (userType === UserType.SITE_MANAGEMENT) {
    return resolvedSiteManagementId === String(userId);
  }
  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    return assignedSiteIds.some((id) => String(id) === resolvedSiteManagementId);
  }
  return true;
}

const listManualEntryRequests = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user as UserPayload;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const statusTokens = String(req.query.status ?? "")
      .split(",")
      .map((token) => token.trim())
      .filter(Boolean)
      .map((token) => parseInt(token, 10))
      .filter((value) => !Number.isNaN(value));
    const status = statusTokens.length === 1 ? statusTokens[0] : undefined;
    const statusIn = statusTokens.length > 1 ? statusTokens : undefined;
    const search = (req.query.search as string)?.trim();
    const fromDate = (req.query.fromDate as string)?.trim();
    const toDate = (req.query.toDate as string)?.trim();
    const shiftDate = (req.query.shiftDate as string)?.trim();
    const siteIdParam = ((req.query.siteManagementId || req.query.siteId) as string)?.trim();
    const siteSupervisorIdParam = (req.query.siteSupervisorId as string)?.trim();
    const assigneeUserTypeRaw = req.query.assigneeUserType
      ? parseInt(String(req.query.assigneeUserType), 10)
      : undefined;
    const assigneeUserTypeFilter =
      assigneeUserTypeRaw === UserType.GUARD || assigneeUserTypeRaw === UserType.SITE_SUPERVISOR
        ? assigneeUserTypeRaw
        : undefined;
    const companyTz = await getCompanyAttendanceTimezone(String(companyId));
    const zone = resolveAttendanceZone(companyTz);

    const match: Record<string, unknown> = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    };

    const hasPenalty = req.query.hasPenalty === "true";
    if (hasPenalty) {
      // Penalties module: day-final actions — Absent, Half day, or Penalty
      // Pending / cancelled / rejected: use requested actionType (never applied).
      // Applied / superseded / revoked: use appliedActionType (what company actually applied).
      const dayFinalActionTypes = [
        ManualEntryActionType.PENALTY_DEDUCTION,
        ManualEntryActionType.HALF_DAY,
        ManualEntryActionType.ABSENT,
      ];
      match.$or = [
        {
          status: {
            $in: [
              ManualEntryRequestStatus.PENDING,
              ManualEntryRequestStatus.CANCELLED,
              ManualEntryRequestStatus.REJECTED,
            ],
          },
          actionType: { $in: dayFinalActionTypes },
        },
        {
          status: {
            $nin: [
              ManualEntryRequestStatus.PENDING,
              ManualEntryRequestStatus.CANCELLED,
              ManualEntryRequestStatus.REJECTED,
            ],
          },
          appliedActionType: { $in: dayFinalActionTypes },
        },
      ];
    }

    if (userType === UserType.GUARD) {
      match.guardId = new mongoose.Types.ObjectId(String(userId));
    } else if (
      userType === UserType.SITE_MANAGEMENT ||
      userType === UserType.SITE_SUPERVISOR
    ) {
      const scoped = await applySiteSideManualEntryScope(match, userType, userId, companyId);
      if (!scoped) {
        return preparePaginationResponse(StatusCodes.OK, req, res, [], {
          total: 0,
          page,
          limit,
        });
      }
    } else if (
      [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.ADMIN, UserType.SUB_ADMIN].includes(
        userType
      )
    ) {
      let supervisorSiteIds: mongoose.Types.ObjectId[] | null = null;
      if (siteSupervisorIdParam && mongoose.Types.ObjectId.isValid(siteSupervisorIdParam)) {
        supervisorSiteIds = await getSiteSupervisorAssignedSiteIds(
          siteSupervisorIdParam,
          companyId
        );
      }

      if (siteIdParam && mongoose.Types.ObjectId.isValid(siteIdParam)) {
        const siteObjectId = new mongoose.Types.ObjectId(siteIdParam);
        if (
          supervisorSiteIds &&
          !supervisorSiteIds.some((id) => String(id) === String(siteObjectId))
        ) {
          match.siteManagementId = { $in: [] };
        } else {
          match.siteManagementId = siteObjectId;
        }
      } else if (supervisorSiteIds) {
        match.siteManagementId = { $in: supervisorSiteIds };
      }
    }

    if (statusIn?.length) {
      match.status = { $in: statusIn };
    } else if (status) {
      match.status = status;
    }

    if (fromDate || toDate) {
      const createdAtFilter: Record<string, Date> = {};
      if (fromDate) {
        createdAtFilter.$gte = moment.tz(fromDate, "YYYY-MM-DD", zone).startOf("day").toDate();
      }
      if (toDate) {
        createdAtFilter.$lte = moment.tz(toDate, "YYYY-MM-DD", zone).endOf("day").toDate();
      }
      match.createdAt = createdAtFilter;
    }

    if (shiftDate) {
      const shiftDayStart = moment.tz(shiftDate, "YYYY-MM-DD", zone).startOf("day").toDate();
      const shiftDayEnd = moment.tz(shiftDate, "YYYY-MM-DD", zone).endOf("day").toDate();
      match.date = { $gte: shiftDayStart, $lte: shiftDayEnd };
    }

    const pipeline: mongoose.PipelineStage[] = [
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
    ];

    if (assigneeUserTypeFilter != null) {
      pipeline.push({
        $match: { "guard.userType": assigneeUserTypeFilter },
      });
    }

    pipeline.push(
      {
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          as: "schedule",
        },
      },
      { $unwind: { path: "$schedule", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "shiftings",
          localField: "schedule.shiftId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                shiftName: 1,
                startTime: 1,
                endTime: 1,
              },
            },
          ],
          as: "shift",
        },
      },
      { $unwind: { path: "$shift", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "attendances",
          let: { attendanceId: "$attendanceId" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$_id", "$$attendanceId"] },
              },
            },
            {
              $project: {
                checkIn: 1,
                checkOut: 1,
                autoCheckedOut: 1,
              },
            },
          ],
          as: "targetAttendanceArr",
        },
      },
      {
        $addFields: {
          targetAttendance: { $arrayElemAt: ["$targetAttendanceArr", 0] },
        },
      }
    );

    if (search) {
      pipeline.push({
        $match: {
          $or: [
            { "guard.name": { $regex: search, $options: "i" } },
            { "guard.email": { $regex: search, $options: "i" } },
            { "site.name": { $regex: search, $options: "i" } },
          ],
        },
      });
    }

    const countPipeline = [...pipeline, { $count: "total" }];
    const listPipeline = [
      ...pipeline,
      { $sort: { createdAt: -1 as const } },
      { $skip: skip },
      { $limit: limit },
      ...buildManualEntryActorUserLookupStages(),
      {
        $project: {
          guardId: 1,
          siteManagementId: 1,
          schedulingId: 1,
          date: 1,
          actionType: 1,
          checkInTime: 1,
          checkOutTime: 1,
          penaltyAmount: 1,
          appliedActionType: 1,
          appliedCheckInTime: 1,
          appliedCheckOutTime: 1,
          appliedPenaltyAmount: 1,
          reason: 1,
          status: 1,
          source: 1,
          requestedBy: 1,
          requestedByUserType: 1,
          appliedBy: 1,
          appliedAt: 1,
          rejectedBy: 1,
          rejectedAt: 1,
          rejectionReason: 1,
          attendanceId: 1,
          createdAt: 1,
          requestedByUser: 1,
          appliedByUser: 1,
          rejectedByUser: 1,
          guard: { name: 1, email: 1, isActive: 1, isDeleted: 1 },
          site: { name: 1 },
          schedule: { fromDate: 1, toDate: 1, shiftId: 1 },
          shift: { shiftName: 1, startTime: 1, endTime: 1 },
          targetAttendance: {
            checkIn: "$targetAttendance.checkIn",
            checkOut: "$targetAttendance.checkOut",
            autoCheckedOut: "$targetAttendance.autoCheckedOut",
          },
        },
      },
    ];

    const [countResult, rows] = await Promise.all([
      ManualEntryRequest.aggregate(countPipeline),
      ManualEntryRequest.aggregate(listPipeline),
    ]);

    const total = countResult[0]?.total ?? 0;

    // Only the APPLIED request that owns the daily stamp is the active day-final action.
    const requestIds = rows.map((row: any) => row._id).filter(Boolean);
    const activeStampIds = new Set<string>();
    if (requestIds.length) {
      const stamped = await DailyAttendance.find({
        companyId,
        isDeleted: 0,
        hasManualEntryAction: true,
        manualEntryRequestId: { $in: requestIds },
      })
        .select("manualEntryRequestId")
        .lean();
      for (const daily of stamped) {
        if (daily.manualEntryRequestId) {
          activeStampIds.add(String(daily.manualEntryRequestId));
        }
      }
    }
    for (const row of rows as any[]) {
      row.isDayFinalAttendanceAction = activeStampIds.has(String(row._id));
    }

    await attachPreviousDayFinalPreviews({
      rows: rows as any[],
      companyId,
      getGuardId: (row) => row.guardId?._id || row.guardId,
      getInstant: (row) => row.date || row.appliedAt || row.createdAt,
      getExclude: (row) => ({ manualEntryId: row._id }),
    });

    return preparePaginationResponse(StatusCodes.OK, req, res, rows, {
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

const getManualEntryRequestDetail = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user as UserPayload;
    const requestId = String(req.query.id ?? "");

    const match: Record<string, unknown> = {
      _id: new mongoose.Types.ObjectId(requestId),
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    };

    if (userType === UserType.GUARD) {
      match.guardId = new mongoose.Types.ObjectId(String(userId));
    } else if (
      userType === UserType.SITE_MANAGEMENT ||
      userType === UserType.SITE_SUPERVISOR
    ) {
      const scoped = await applySiteSideManualEntryScope(match, userType, userId, companyId);
      if (!scoped) {
        return prepareErrorResponse(req, res, "attendance.Manual_entry_not_found", StatusCodes.NOT_FOUND);
      }
    }

    const row = await ManualEntryRequest.findOne(match).lean();
    if (!row) {
      return prepareErrorResponse(req, res, "attendance.Manual_entry_not_found", StatusCodes.NOT_FOUND);
    }

    const [guard, site, schedule, requestedByUser, appliedByUser, rejectedByUser] = await Promise.all([
      User.findById(row.guardId).select("name email isActive isDeleted").lean(),
      User.findById(row.siteManagementId).select("name").lean(),
      Scheduling.findById(row.schedulingId).lean(),
      row.requestedBy ? User.findById(row.requestedBy).select("name userType").lean() : null,
      row.appliedBy ? User.findById(row.appliedBy).select("name userType").lean() : null,
      row.rejectedBy ? User.findById(row.rejectedBy).select("name userType").lean() : null,
    ]);

    const shift = schedule?.shiftId
      ? await Shifting.findOne({ _id: schedule.shiftId, isDeleted: 0 })
          .select("shiftName startTime endTime")
          .lean()
      : null;

    const shiftContext = await buildManualEntryShiftContext(row, {
      guardName: guard?.name,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Manual_entry_detail_success", {
      ...row,
      guard,
      site,
      schedule,
      shift,
      requestedByUser: requestedByUser
        ? { _id: requestedByUser._id, name: requestedByUser.name, userType: requestedByUser.userType }
        : null,
      appliedByUser: appliedByUser
        ? { _id: appliedByUser._id, name: appliedByUser.name, userType: appliedByUser.userType }
        : null,
      rejectedByUser: rejectedByUser
        ? { _id: rejectedByUser._id, name: rejectedByUser.name, userType: rejectedByUser.userType }
        : null,
      shiftContext,
      requestActionHistory: shiftContext.requestActionHistory ?? [],
      shiftActionHistoryByRequest: shiftContext.shiftActionHistoryByRequest ?? [],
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

const getManualEntryShiftContext = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: userId } = req.user as UserPayload;
    const guardId =
      userType === UserType.GUARD ? String(userId) : String(req.query.guardId ?? "");
    const schedulingId = String(req.query.schedulingId ?? "");
    const date = String(req.query.date ?? "");

    const scheduling = await resolveSchedulingContext(schedulingId, guardId, String(companyId));
    if (!scheduling) {
      return prepareErrorResponse(req, res, "attendance.No_active_scheduling", StatusCodes.BAD_REQUEST);
    }

    if (
      userType === UserType.SITE_MANAGEMENT ||
      userType === UserType.SITE_SUPERVISOR
    ) {
      const ownsSite = await assertSiteActorOwnsSiteManagementId(
        userType,
        userId,
        companyId,
        scheduling.siteManagementId
      );
      if (!ownsSite) {
        return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
      }
    }

    const guard = await User.findById(guardId).select("name").lean();
    const shiftContext = await buildManualEntryShiftContextForDay({
      guardId,
      companyId: String(companyId),
      schedulingId,
      date,
      guardName: guard?.name,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Manual_entry_detail_success", {
      shiftContext,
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

const submitManualEntryCreate = async (req: Request, res: Response) => {
  const { guardId, schedulingId, date, actionType, checkInTime, checkOutTime, penaltyAmount, reason, attendanceId } =
    req.body;
  const lock = await acquireLock(buildLockKey(String(guardId), String(schedulingId), String(date)));
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  let companyRequest: Awaited<ReturnType<typeof createManualEntryRequestRecord>> | null = null;

  try {
    const companyId = String(await getCompanyId(req));
    const { userType, _id: userId } = req.user as UserPayload;
    const actorId = String(userId ?? "").trim();

    if (!mongoose.Types.ObjectId.isValid(actorId)) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    const scheduling = await resolveSchedulingContext(schedulingId, guardId, companyId);
    if (!scheduling) {
      return prepareErrorResponse(req, res, "attendance.No_active_scheduling", StatusCodes.BAD_REQUEST);
    }

    const siteManagementId = resolveSchedulingSiteManagementId(scheduling.siteManagementId);
    if (!siteManagementId) {
      return prepareErrorResponse(req, res, "site.Site_not_found", StatusCodes.BAD_REQUEST);
    }

    if (
      userType === UserType.SITE_MANAGEMENT ||
      userType === UserType.SITE_SUPERVISOR
    ) {
      const ownsSite = await assertSiteActorOwnsSiteManagementId(
        userType,
        userId,
        companyId,
        siteManagementId
      );
      if (!ownsSite) {
        return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
      }
    }

    const subjectGuardCheck = await assertSiteSupervisorManualEntrySubjectIsGuard({
      actorUserType: userType,
      subjectUserId: String(guardId),
      companyId,
    });
    if (subjectGuardCheck.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        subjectGuardCheck.message,
        StatusCodes.FORBIDDEN
      );
    }

    const sharedPayload = {
      guardId,
      companyId,
      siteManagementId,
      schedulingId,
      date,
      actionType,
      checkInTime,
      checkOutTime,
      penaltyAmount,
      reason,
      requestedBy: actorId,
      requestedByUserType: userType,
      attendanceId: attendanceId || null,
    };

    if (userType === UserType.SITE_SUPERVISOR) {
      const request = await createManualEntryRequestRecord({
        ...sharedPayload,
        source: ManualEntrySource.SITE_REQUEST,
      });

      await sendManualEntryRequestNotification({
        request,
        companyId,
        senderId: String(userId),
      });

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "attendance.Manual_entry_request_submitted",
        request
      );
    }

    if (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) {
      companyRequest = await createManualEntryRequestRecord({
        ...sharedPayload,
        source: ManualEntrySource.COMPANY_DIRECT,
      });

      const applyResult = await applyManualEntryAction({
        guardId,
        schedulingId,
        companyId,
        siteManagementId,
        date,
        actionType,
        checkInTime,
        checkOutTime,
        penaltyAmount,
        reason,
        actorId,
        actorUserType: userType,
        source: ManualEntrySource.COMPANY_DIRECT,
        manualEntryRequestId: companyRequest._id,
        attendanceId: attendanceId || companyRequest.attendanceId || null,
        ipAddress: req.ip?.split(":").pop(),
      });

      companyRequest.status = ManualEntryRequestStatus.APPLIED;
      companyRequest.appliedBy = new mongoose.Types.ObjectId(actorId);
      companyRequest.appliedAt = new Date();
      companyRequest.attendanceId = applyResult.attendanceId;
      companyRequest.appliedActionType = actionType ?? null;
      companyRequest.appliedCheckInTime = checkInTime?.trim() || null;
      companyRequest.appliedCheckOutTime = checkOutTime?.trim() || null;
      companyRequest.appliedPenaltyAmount =
        actionType === ManualEntryActionType.PENALTY_DEDUCTION
          ? Number(penaltyAmount ?? 0) || null
          : null;
      await companyRequest.save();

      const savedRequest = companyRequest;
      companyRequest = null;

      return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Manual_entry_applied", {
        request: savedRequest,
        ...applyResult,
      });
    }

    return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
  } catch (error: any) {
    if (companyRequest?._id) {
      await ManualEntryRequest.updateOne(
        { _id: companyRequest._id },
        {
          $set: {
            status: ManualEntryRequestStatus.CANCELLED,
          },
        }
      ).catch((): void => {
        return;
      });
    }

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

const approveManualEntryRequest = async (req: Request, res: Response) => {
  const {
    requestId,
    appliedActionType,
    appliedCheckInTime,
    appliedCheckOutTime,
    appliedPenaltyAmount,
  } = req.body;
  const requestLock = await acquireLock(buildManualEntryApproveLockKey(String(requestId)));
  if (!requestLock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  let dayLock: unknown = null;

  try {
    const companyId = String(await getCompanyId(req));
    const { userType, _id: userId } = req.user as UserPayload;

    if (userType !== UserType.COMPANY && userType !== UserType.COMPANY_ROLE) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    const request = await ManualEntryRequest.findOne({
      _id: requestId,
      companyId,
      status: ManualEntryRequestStatus.PENDING,
      isDeleted: 0,
    });

    if (!request) {
      return prepareErrorResponse(req, res, "attendance.Manual_entry_not_found", StatusCodes.NOT_FOUND);
    }

    const guardUser = await User.findOne({
      _id: request.guardId,
      isDeleted: 0,
      isActive: 1,
    });
    if (!guardUser) {
      return prepareErrorResponse(req, res, "attendance.Employee_inactive_or_deleted", StatusCodes.BAD_REQUEST);
    }

    dayLock = await acquireManualEntryDayLock(
      String(request.guardId),
      String(request.schedulingId),
      request.date
    );
    if (!dayLock) {
      return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
    }

    if (request.actionType === ManualEntryActionType.DELETE_ATTENDANCE) {
      await finalizeApprovedAttendanceDeleteRequest({
        request,
        companyId,
      });

      request.status = ManualEntryRequestStatus.APPLIED;
      request.appliedBy = new mongoose.Types.ObjectId(String(userId));
      request.appliedAt = new Date();
      request.appliedActionType = ManualEntryActionType.DELETE_ATTENDANCE;
      await request.save();

      await sendManualEntryApprovedNotification({
        request,
        senderId: String(userId),
      });

      return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Manual_entry_delete_applied", {
        request,
      });
    }

    if (request.actionType === ManualEntryActionType.EDIT_ATTENDANCE) {
      await finalizeApprovedAttendanceEditRequest({
        request,
        companyId,
        actorId: String(userId),
      });

      request.status = ManualEntryRequestStatus.APPLIED;
      request.appliedBy = new mongoose.Types.ObjectId(String(userId));
      request.appliedAt = new Date();
      request.appliedActionType = ManualEntryActionType.EDIT_ATTENDANCE;
      request.appliedCheckInTime = request.checkInTime;
      request.appliedCheckOutTime = request.checkOutTime;
      await request.save();

      await sendManualEntryApprovedNotification({
        request,
        senderId: String(userId),
      });

      return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Manual_entry_edit_applied", {
        request,
      });
    }

    const appliedFields = await resolveAppliedManualEntryFields({
      request,
      appliedActionType:
        appliedActionType != null ? Number(appliedActionType) : undefined,
      appliedCheckInTime,
      appliedCheckOutTime,
      appliedPenaltyAmount:
        appliedPenaltyAmount != null ? Number(appliedPenaltyAmount) : undefined,
    });

    const applyResult = await applyManualEntryAction({
      guardId: String(request.guardId),
      schedulingId: String(request.schedulingId),
      companyId,
      siteManagementId: String(request.siteManagementId),
      date: request.date,
      actionType: appliedFields.appliedActionType,
      checkInTime: appliedFields.appliedCheckInTime,
      checkOutTime: appliedFields.appliedCheckOutTime,
      penaltyAmount: appliedFields.appliedPenaltyAmount,
      reason: request.reason,
      actorId: String(userId),
      actorUserType: userType,
      source: ManualEntrySource.SITE_REQUEST,
      manualEntryRequestId: request._id,
      attendanceId: request.attendanceId || null,
      ipAddress: req.ip?.split(":").pop(),
    });

    request.status = ManualEntryRequestStatus.APPLIED;
    request.appliedBy = new mongoose.Types.ObjectId(String(userId));
    request.appliedAt = new Date();
    request.attendanceId = applyResult.attendanceId;
    request.appliedActionType = appliedFields.appliedActionType;
    request.appliedCheckInTime = appliedFields.appliedCheckInTime;
    request.appliedCheckOutTime = appliedFields.appliedCheckOutTime;
    request.appliedPenaltyAmount = appliedFields.appliedPenaltyAmount;
    await request.save();

    await sendManualEntryApprovedNotification({
      request,
      senderId: String(userId),
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Manual_entry_applied", {
      request,
      ...applyResult,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLocks(dayLock, requestLock);
  }
};

const rejectManualEntryRequest = async (req: Request, res: Response) => {
  const { requestId, rejectionReason } = req.body;
  const requestLock = await acquireLock(buildManualEntryRejectLockKey(String(requestId)));
  if (!requestLock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  let dayLock: unknown = null;

  try {
    const companyId = String(await getCompanyId(req));
    const { userType, _id: userId } = req.user as UserPayload;

    if (userType !== UserType.COMPANY && userType !== UserType.COMPANY_ROLE) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    const request = await ManualEntryRequest.findOne({
      _id: requestId,
      companyId,
      status: ManualEntryRequestStatus.PENDING,
      isDeleted: 0,
    });

    if (!request) {
      return prepareErrorResponse(req, res, "attendance.Manual_entry_not_found", StatusCodes.NOT_FOUND);
    }

    const guardUser = await User.findOne({
      _id: request.guardId,
      isDeleted: 0,
      isActive: 1,
    });
    if (!guardUser) {
      return prepareErrorResponse(req, res, "attendance.Employee_inactive_or_deleted", StatusCodes.BAD_REQUEST);
    }

    dayLock = await acquireManualEntryDayLock(
      String(request.guardId),
      String(request.schedulingId),
      request.date
    );
    if (!dayLock) {
      return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
    }

    await revertManualEntryRequestEffects({
      request,
      companyId,
    });

    request.status = ManualEntryRequestStatus.REJECTED;
    request.rejectedBy = new mongoose.Types.ObjectId(String(userId));
    request.rejectedAt = new Date();
    request.rejectionReason = rejectionReason?.trim();
    await request.save();

    await sendManualEntryRejectedNotification({
      request,
      senderId: String(userId),
      rejectionReason: request.rejectionReason,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Manual_entry_rejected", request);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLocks(dayLock, requestLock);
  }
};

const submitManualEntryEdit = async (req: Request, res: Response) => {
  const { attendanceId, type, time, date } = req.body;
  const attendanceLock = await acquireLock(
    buildManualAttendanceUpdateLockKey(String(attendanceId ?? ""))
  );
  if (!attendanceLock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  let dayLock: unknown = null;

  try {
    const companyId = String(await getCompanyId(req));
    const { userType, _id: userId } = req.user as UserPayload;
    const reason = req.body?.reason as string | undefined;

    if (userType !== UserType.SITE_SUPERVISOR) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    if (!mongoose.Types.ObjectId.isValid(String(attendanceId ?? ""))) {
      return prepareErrorResponse(req, res, "attendance.Invalid_attendance_id", StatusCodes.BAD_REQUEST);
    }

    if (type !== 1 && type !== 2) {
      return prepareErrorResponse(req, res, "validation.type_required", StatusCodes.BAD_REQUEST);
    }

    if (!time || typeof time !== "string") {
      return prepareErrorResponse(req, res, "validation.time_required", StatusCodes.BAD_REQUEST);
    }

    const attendance = await Attendance.findOne({
      _id: attendanceId,
      isDeleted: 0,
    })
      .populate({
        path: "schedulingId",
        select: "assigneeId companyId siteManagementId",
        match: { companyId },
      })
      .select("userId checkIn schedulingId")
      .lean();

    if (!attendance?.schedulingId) {
      return prepareErrorResponse(req, res, "attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }

    const scheduling = attendance.schedulingId as unknown as {
      _id: mongoose.Types.ObjectId;
      assigneeId?: mongoose.Types.ObjectId;
      siteManagementId?: mongoose.Types.ObjectId;
    };

    const siteManagementId = resolveSchedulingSiteManagementId(scheduling.siteManagementId);
    const ownsSite = await assertSiteActorOwnsSiteManagementId(
      userType,
      userId,
      companyId,
      siteManagementId
    );
    if (!ownsSite) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    const companyTz = await getCompanyAttendanceTimezone(companyId);
    const zone = resolveAttendanceZone(companyTz);
    const baseDateStr = date
      ? moment(date).format("YYYY-MM-DD")
      : moment(attendance.checkIn).tz(zone).format("YYYY-MM-DD");
    const guardId = String(scheduling.assigneeId ?? attendance.userId);
    const schedulingId = String(scheduling._id);

    const subjectGuardCheck = await assertSiteSupervisorManualEntrySubjectIsGuard({
      actorUserType: userType,
      subjectUserId: guardId,
      companyId,
    });
    if (subjectGuardCheck.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        subjectGuardCheck.message,
        StatusCodes.FORBIDDEN
      );
    }

    dayLock = await acquireManualEntryDayLock(guardId, schedulingId, baseDateStr);
    if (!dayLock) {
      return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
    }

    const request = await submitSiteAttendanceEditRequest({
      attendanceId: String(attendanceId),
      companyId,
      siteManagementId,
      requestedBy: String(userId),
      type: Number(type) as 1 | 2,
      time,
      date: baseDateStr,
      reason,
    });

    await sendManualEntryRequestNotification({
      request,
      companyId,
      senderId: String(userId),
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Manual_entry_edit_request_submitted",
      request
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLocks(dayLock, attendanceLock);
  }
};

const submitManualEntryDelete = async (req: Request, res: Response) => {
  const attendanceId = String(req.query._id ?? req.body?.attendanceId ?? "");
  const attendanceLock = await acquireLock(buildManualEntryDeleteLockKey(attendanceId));
  if (!attendanceLock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  let dayLock: unknown = null;

  try {
    const companyId = String(await getCompanyId(req));
    const { userType, _id: userId } = req.user as UserPayload;
    const reason = req.body?.reason as string | undefined;

    if (userType !== UserType.SITE_SUPERVISOR) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    if (!mongoose.Types.ObjectId.isValid(attendanceId)) {
      return prepareErrorResponse(req, res, "attendance.Invalid_attendance_id", StatusCodes.BAD_REQUEST);
    }

    const attendance = await Attendance.findOne({
      _id: attendanceId,
      isDeleted: 0,
    })
      .populate({
        path: "schedulingId",
        select: "assigneeId companyId siteManagementId",
        match: { companyId },
      })
      .select("userId checkIn schedulingId")
      .lean();

    if (!attendance?.schedulingId) {
      const deletedAttendance = await Attendance.findOne({
        _id: attendanceId,
        isDeleted: 1,
      })
        .populate({
          path: "schedulingId",
          select: "assigneeId companyId siteManagementId",
          match: { companyId },
        })
        .select("schedulingId")
        .lean();

      if (deletedAttendance?.schedulingId) {
        const deletedScheduling = deletedAttendance.schedulingId as unknown as {
          siteManagementId?: mongoose.Types.ObjectId;
        };

        if (String(deletedScheduling.siteManagementId) === String(userId)) {
          return prepareErrorResponse(
            req,
            res,
            "attendance.attendance_entry_already_deleted_refresh",
            StatusCodes.CONFLICT
          );
        }
      }

      return prepareErrorResponse(req, res, "attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }

    const scheduling = attendance.schedulingId as unknown as {
      _id: mongoose.Types.ObjectId;
      assigneeId?: mongoose.Types.ObjectId;
      siteManagementId?: mongoose.Types.ObjectId;
    };

    const siteManagementId = resolveSchedulingSiteManagementId(scheduling.siteManagementId);
    const ownsSite = await assertSiteActorOwnsSiteManagementId(
      userType,
      userId,
      companyId,
      siteManagementId
    );
    if (!ownsSite) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    const companyTz = await getCompanyAttendanceTimezone(companyId);
    const zone = resolveAttendanceZone(companyTz);
    const baseDateStr = moment(attendance.checkIn).tz(zone).format("YYYY-MM-DD");
    const guardId = String(scheduling.assigneeId ?? attendance.userId);
    const schedulingId = String(scheduling._id);

    const subjectGuardCheck = await assertSiteSupervisorManualEntrySubjectIsGuard({
      actorUserType: userType,
      subjectUserId: guardId,
      companyId,
    });
    if (subjectGuardCheck.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        subjectGuardCheck.message,
        StatusCodes.FORBIDDEN
      );
    }

    dayLock = await acquireManualEntryDayLock(guardId, schedulingId, baseDateStr);
    if (!dayLock) {
      return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
    }

    const request = await submitSiteAttendanceDeleteRequest({
      attendanceId,
      companyId,
      siteManagementId,
      requestedBy: String(userId),
      reason,
    });

    await sendManualEntryRequestNotification({
      request,
      companyId,
      senderId: String(userId),
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Manual_entry_delete_request_submitted",
      request
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLocks(dayLock, attendanceLock);
  }
};

const cancelManualEntryRequest = async (req: Request, res: Response) => {
  const { requestId } = req.body;
  const requestLock = await acquireLock(buildManualEntryCancelLockKey(String(requestId)));
  if (!requestLock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  let dayLock: unknown = null;

  try {
    const companyId = String(await getCompanyId(req));
    const { userType, _id: userId } = req.user as UserPayload;

    if (userType !== UserType.SITE_SUPERVISOR) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    const request = await ManualEntryRequest.findOne({
      _id: requestId,
      companyId,
      status: ManualEntryRequestStatus.PENDING,
      source: ManualEntrySource.SITE_REQUEST,
      isDeleted: 0,
    });

    if (!request) {
      const processedRequest = await ManualEntryRequest.findOne({
        _id: requestId,
        companyId,
        source: ManualEntrySource.SITE_REQUEST,
        isDeleted: 0,
      });

      if (processedRequest) {
        return prepareErrorResponse(
          req,
          res,
          "attendance.Manual_entry_request_already_processed",
          StatusCodes.CONFLICT
        );
      }

      return prepareErrorResponse(req, res, "attendance.Manual_entry_not_found", StatusCodes.NOT_FOUND);
    }

    const ownsSite = await assertSiteActorOwnsSiteManagementId(
      userType,
      userId,
      companyId,
      request.siteManagementId
    );
    if (!ownsSite) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    dayLock = await acquireManualEntryDayLock(
      String(request.guardId),
      String(request.schedulingId),
      request.date
    );
    if (!dayLock) {
      return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
    }

    const cancelledRequest = await cancelSitePendingManualEntryRequest({
      requestId: String(requestId),
      companyId,
      siteManagementId: String(request.siteManagementId),
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Manual_entry_request_cancelled",
      cancelledRequest
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    await releaseLocks(dayLock, requestLock);
  }
};

const submitManualAttendanceTimes = async (req: Request, res: Response) => {
  const { guardId, schedulingId, date, checkInTime, checkOutTime } = req.body;
  const lock = await acquireLock(buildLockKey(String(guardId), String(schedulingId), String(date)));
  if (!lock) {
    return prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  try {
    const companyId = String(await getCompanyId(req));
    const { userType, _id: userId } = req.user as UserPayload;

    if (![UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR].includes(userType)) {
      return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
    }

    const scheduling = await resolveSchedulingContext(schedulingId, guardId, companyId);
    if (!scheduling) {
      return prepareErrorResponse(req, res, "attendance.No_active_scheduling", StatusCodes.BAD_REQUEST);
    }

    if (userType === UserType.SITE_SUPERVISOR) {
      const ownsSite = await assertSiteActorOwnsSiteManagementId(
        userType,
        userId,
        companyId,
        scheduling.siteManagementId
      );
      if (!ownsSite) {
        return prepareErrorResponse(req, res, "error.unauthorized", StatusCodes.FORBIDDEN);
      }
    }

    const subjectGuardCheck = await assertSiteSupervisorManualEntrySubjectIsGuard({
      actorUserType: userType,
      subjectUserId: String(guardId),
      companyId,
    });
    if (subjectGuardCheck.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        subjectGuardCheck.message,
        StatusCodes.FORBIDDEN
      );
    }

    const result = await applyManualAttendanceTimesOnly({
      guardId,
      schedulingId,
      companyId,
      date,
      checkInTime,
      checkOutTime,
      actorId: String(userId),
      actorUserType: userType,
      ipAddress: req.ip?.split(":").pop(),
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Manual_attendance_created_successfully",
      result
    );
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

const revokeManualEntryPenalty = async (req: Request, res: Response) => {
  try {
    const { requestId, revokeReason, attendanceAction } = req.body as {
      requestId?: string;
      revokeReason?: string | null;
      attendanceAction?: "approve" | "keep_previous" | null;
    };
    const companyId = String(await getCompanyId(req));
    const { userType, _id: actorId } = req.user as UserPayload;

    if (![UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }
    if (!requestId || !mongoose.Types.ObjectId.isValid(requestId)) {
      return prepareErrorResponse(req, res, "attendance.manual_entry_not_found", StatusCodes.BAD_REQUEST);
    }

    const { request } = await revokeAppliedManualEntryPenalty({
      requestId,
      companyId,
      revokedBy: actorId,
      revokedByUserType: userType,
      revokeReason,
      attendanceAction,
    });

    return prepareSuccessResponse(StatusCodes.OK, req, res, "penalty.revoked", request);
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
  listManualEntryRequests,
  getManualEntryRequestDetail,
  getManualEntryShiftContext,
  submitManualEntryCreate,
  submitManualAttendanceTimes,
  submitManualEntryEdit,
  submitManualEntryDelete,
  cancelManualEntryRequest,
  approveManualEntryRequest,
  rejectManualEntryRequest,
  revokeManualEntryPenalty,
};
