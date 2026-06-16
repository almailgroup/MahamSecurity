import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  AttendanceApprovalStatus,
  AttendanceApprovalType,
  AttendanceRejectionActionType,
  UserType,
} from "../../utils/enum";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import { isCheckInApprovalType } from "../../utils/helper/attendanceApprovalTypeHelper";
import { applyApprovalRequestAction } from "../../utils/helper/attendanceApprovalActionHelper";
import { buildAttendanceApprovalActionLockKey } from "../../utils/helper/attendanceRedisLockHelper";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import { enrichApprovalRowsWithRepeatFlags } from "../../utils/helper/attendanceApprovalListHelper";
import {
  attachApprovalStatusMeta,
  buildEffectiveStatusAggregationStages,
  canCompanyActOnApproval,
  canSiteActOnApproval,
  hydrateApprovalActorStatuses,
  syncApprovalDocumentStatuses,
} from "../../utils/helper/attendanceApprovalStatusHelper";
import { removePenaltyFromSalary } from "../../utils/helper/attendanceApprovalRejectionHelper";
import { clearDailyAttendanceRejectionAction, isDailyAttendanceRejectionLocked } from "../../utils/helper/dailyAttendanceApprovalActionHelper";
import {
  buildShiftActionContext,
  listShiftActionHistory,
  listShiftActionHistoryGroupedByRequest,
  recordShiftActionHistory,
} from "../../utils/helper/attendanceShiftActionHistoryHelper";
import { AttendanceShiftHistoryEventType } from "../../utils/enum";
import {
  updateDailyAttendanceForCheckIn,
  updateDailyAttendanceForCheckOut,
} from "../../utils/helper/dailyAttendanceHelper";
import { sendAttendanceApprovalGrantedNotification } from "../../utils/helper/notificationHelper";
import newPayrollController from "../payroll/newPayrollController";
import { UserPayload } from "../../utils/interface/user";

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

    const status = parseOptionalStatusQuery(req.query.status);
    const siteStatusFilter = parseOptionalStatusQuery(req.query.siteStatus);
    const search = (req.query.search as string)?.trim();
    const fromDate = (req.query.fromDate as string)?.trim();
    const toDate = (req.query.toDate as string)?.trim();

    const companyTz = await getCompanyAttendanceTimezone(String(companyId));

    const match: Record<string, unknown> = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    };

    if (userType === UserType.SITES) {
      match.siteId = new mongoose.Types.ObjectId(String(userId));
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

    const statusFilterBy = userType === UserType.SITES ? "site" : "company";

    const extraFilters =
      (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) &&
      siteStatusFilter != null
        ? { siteStatus: siteStatusFilter }
        : undefined;

    const postStatusStages: mongoose.PipelineStage[] = [
      ...buildEffectiveStatusAggregationStages(status, statusFilterBy, extraFilters),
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
      {
        $project: {
          attendanceId: 1,
          guardId: 1,
          siteId: 1,
          schedulingId: 1,
          type: 1,
          status: "$effectiveStatus",
          siteStatus: "$_siteStatus",
          companyStatus: "$_companyStatus",
          effectiveStatus: 1,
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
          shiftRejectionId: 1,
          rejectedAt: 1,
          isManualEntry: 1,
          createdAt: 1,
          "guard.name": 1,
          "guard.email": 1,
          "guard.profileImage": 1,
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

    const enrichedRows = (await enrichApprovalRowsWithRepeatFlags(rows, companyTz)).map((row) =>
      attachApprovalStatusMeta(row)
    );

    // Backfill legacy rows: under the old dual-approval rule, company-only approve left
    // effectiveStatus Pending and never ran finalizeApprovedRequest. With the new rule
    // (company decision final), those rows show Approved but attendance/payroll may still
    // be PENDING — reconcile on list load so they are finalized without a migration script.
    await Promise.all(
      enrichedRows
        .filter((row) => row.effectiveStatus === AttendanceApprovalStatus.APPROVED)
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
    if (userType === UserType.SITES) {
      match.siteId = new mongoose.Types.ObjectId(String(userId));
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
      {
        $project: {
          _id: 1,
          attendanceId: 1,
          guardId: 1,
          siteId: 1,
          schedulingId: 1,
          companyId: 1,
          type: 1,
          status: 1,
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
          shiftRejectionId: 1,
          rejectedAt: 1,
          isManualEntry: 1,
          createdAt: 1,
          "guard.name": 1,
          "guard.email": 1,
          "guard.profileImage": 1,
        },
      },
    ]);

    if (!approval) {
      return prepareErrorResponse(req, res, "attendance.Approval_request_not_found", StatusCodes.NOT_FOUND);
    }

    // Same legacy backfill as list — see reconcileStuckApprovedApproval.
    await reconcileStuckApprovedApproval(approval._id);

    const companyTz = await getCompanyAttendanceTimezone(String(companyId));
    const zone = resolveAttendanceZone(companyTz);
    const refInstant = approval.actualTime;
    const startOfDay = moment.tz(moment(refInstant).valueOf(), zone).startOf("day").toDate();
    const endOfDay = moment.tz(moment(refInstant).valueOf(), zone).endOf("day").toDate();

    const approvalDoc = await AttendanceApproval.findOne({ _id: approval._id, isDeleted: 0 });
    const shiftContext = approvalDoc
      ? await buildShiftActionContext(approvalDoc, startOfDay, endOfDay, {
          guardName: approval.guard?.name,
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
        approvalRequestId: approvalRequestId,
        fullTimeline: true,
      }),
      listShiftActionHistoryGroupedByRequest({
        guardId: approval.guardId,
        schedulingId: approval.schedulingId,
        companyId: historyCompanyId,
        shiftDate: startOfDay,
        endOfDay,
      }),
    ]);

    const [enrichedApproval] = approvalDoc
      ? await enrichApprovalRowsWithRepeatFlags(
          [{ ...approvalDoc.toObject(), guard: approval.guard }],
          companyTz
        )
      : [{ ...approval, sameShiftRequestSequence: 1, isRepeatCheckIn: false, isRepeatCheckOut: false }];

    const approvalWithStatus = attachApprovalStatusMeta(enrichedApproval);

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_detail_fetched", {
      ...approvalWithStatus,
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
  attendance: mongoose.HydratedDocument<any>
) => {
  const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
  const zone = resolveAttendanceZone(companyTz);
  const refInstant = isCheckInApprovalType(approval.type)
    ? attendance.checkIn
    : attendance.checkOut;
  const startOfDay = moment.tz(moment(refInstant).valueOf(), zone).startOf("day").toDate();
  const endOfDay = moment.tz(moment(refInstant).valueOf(), zone).endOf("day").toDate();

  const previousStatus = approval.status;
  approval.status = AttendanceApprovalStatus.APPROVED;
  await approval.save();

  const performedBy = approval.companyApprovedBy ?? approval.siteApprovedBy;
  if (performedBy) {
    await recordShiftActionHistory({
      companyId: approval.companyId,
      guardId: approval.guardId,
      siteId: approval.siteId,
      schedulingId: approval.schedulingId,
      shiftDate: startOfDay,
      approvalRequestId: approval._id,
      eventType: AttendanceShiftHistoryEventType.APPROVED,
      previousStatus,
      newStatus: AttendanceApprovalStatus.APPROVED,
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
    await newPayrollController.updateSalaryForAttendance(attendance);
  }
};

/** Backfill attendance/payroll when effective status is already Approved but finalize never ran (legacy dual-approval). */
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
  if (meta.effectiveStatus !== AttendanceApprovalStatus.APPROVED) {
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
    if (approval.status !== AttendanceApprovalStatus.APPROVED) {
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
  approval.shiftRejectionId = null;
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

    if (![UserType.SITES, UserType.COMPANY].includes(userType)) {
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

    if (userType === UserType.SITES && approval.siteId.toString() !== approverId.toString()) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const actorMeta = hydrateApprovalActorStatuses(approval);
    if (userType === UserType.SITES && !canSiteActOnApproval(actorMeta)) {
      return prepareErrorResponse(req, res, "attendance.Site_approval_locked", StatusCodes.FORBIDDEN);
    }
    if (userType === UserType.COMPANY && !canCompanyActOnApproval(actorMeta)) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const now = moment.utc().toDate();
    const approverObjectId = new mongoose.Types.ObjectId(String(approverId));
    const previousEffectiveStatus = actorMeta.effectiveStatus;

    if (userType === UserType.SITES) {
      approval.siteStatus = AttendanceApprovalStatus.APPROVED;
      approval.siteApprovedBy = approverObjectId;
      approval.siteApprovedAt = now;
    } else {
      approval.companyStatus = AttendanceApprovalStatus.APPROVED;
      approval.companyApprovedBy = approverObjectId;
      approval.companyApprovedAt = now;
    }

    const effectiveMeta = syncApprovalDocumentStatuses(approval);
    await approval.save();

    const attendance = await Attendance.findOne({
      _id: approval.attendanceId,
      isDeleted: 0,
    });
    if (!attendance) {
      return prepareErrorResponse(req, res, "attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }

    const companyTz = await getCompanyAttendanceTimezone(approval.companyId.toString());
    const zone = resolveAttendanceZone(companyTz);
    const refInstant = isCheckInApprovalType(approval.type)
      ? attendance.checkIn
      : attendance.checkOut;

    if (effectiveMeta.effectiveStatus === AttendanceApprovalStatus.APPROVED) {
      const startOfDay = moment.tz(moment(refInstant).valueOf(), zone).startOf("day").toDate();
      const endOfDay = moment.tz(moment(refInstant).valueOf(), zone).endOf("day").toDate();

      if (previousEffectiveStatus === AttendanceApprovalStatus.REJECTED) {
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
      }
      await finalizeApprovedRequest(approval, attendance);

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
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_step_recorded", {
      approval: attachApprovalStatusMeta(approval.toObject()),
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

/** Reject a single approval request (cascades to non-pending only for half-day / absent). */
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
    } = req.body;

    if (![UserType.SITES, UserType.COMPANY].includes(userType)) {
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

    if (userType === UserType.SITES && approval.siteId.toString() !== approverId.toString()) {
      return prepareErrorResponse(req, res, "attendance.Approval_not_allowed", StatusCodes.FORBIDDEN);
    }

    const actorMeta = hydrateApprovalActorStatuses(approval);
    if (userType === UserType.SITES && !canSiteActOnApproval(actorMeta)) {
      return prepareErrorResponse(req, res, "attendance.Site_approval_locked", StatusCodes.FORBIDDEN);
    }
    if (userType === UserType.COMPANY && !canCompanyActOnApproval(actorMeta)) {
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
    const zone = resolveAttendanceZone(companyTz);
    const refInstant = isCheckInApprovalType(approval.type)
      ? attendance.checkIn
      : attendance.checkOut;
    const startOfDay = moment.tz(moment(refInstant).valueOf(), zone).startOf("day").toDate();
    const endOfDay = moment.tz(moment(refInstant).valueOf(), zone).endOf("day").toDate();
    const actionType = Number(rejectionActionType) as AttendanceRejectionActionType;
    const approverObjectId = new mongoose.Types.ObjectId(String(approverId));
    const rejectionInput = {
      actionType,
      penaltyAmount:
        actionType === AttendanceRejectionActionType.PENALTY_DEDUCTION
          ? Number(penaltyAmount)
          : undefined,
    };

    if (userType === UserType.SITES) {
      approval.siteStatus = AttendanceApprovalStatus.REJECTED;
      approval.siteApprovedBy = null;
      approval.siteApprovedAt = null;
    } else {
      approval.companyStatus = AttendanceApprovalStatus.REJECTED;
      approval.companyApprovedBy = null;
      approval.companyApprovedAt = null;
    }

    const effectiveMeta = syncApprovalDocumentStatuses(approval);
    if (effectiveMeta.effectiveStatus !== AttendanceApprovalStatus.REJECTED) {
      await approval.save();
      return prepareSuccessResponse(StatusCodes.OK, req, res, "attendance.Approval_step_recorded", {
        approval: attachApprovalStatusMeta(approval.toObject()),
      });
    }

    const result = await applyApprovalRequestAction({
      triggerApproval: approval,
      approverId: approverObjectId,
      rejectionReason,
      input: rejectionInput,
      startOfDay,
      endOfDay,
      refDate: refInstant,
      actorUserType: userType,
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

export default {
  listAttendanceApprovals,
  getAttendanceApprovalDetail,
  approveAttendanceApproval,
  rejectAttendanceApproval,
};
