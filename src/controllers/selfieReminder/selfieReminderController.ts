import { Request, Response } from "express";
import { exportFileTimestamp } from "../../utils/helper/exportLanguageHelper";
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import path from "path";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import { Attendance } from "../../models/attendanceModel";
import { User } from "../../models/userModel";
import {
  AttendanceApprovalStatus,
  ExportFormat,
  SelfieReminderActionStatus,
  SelfieReminderReviewAction,
  SelfieReminderReviewDecision,
  SelfieReminderStatus,
  SelfieReminderTargetType,
  UserType,
} from "../../utils/enum";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import {
  clearSelfieReminderOnRespond,
  finalizeMissedSelfieRouting,
  isSelfieShiftCompleted,
  listCheckedInGuardsForSelfieReminder,
  reviewSelfieReminder,
  revokeSelfieDayFinalAttendanceAction,
  sendSelfieRemindersByTarget,
} from "../../utils/helper/selfieReminderHelper";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { attachPreviousDayFinalPreviews } from "../../utils/helper/dayFinalRestoreHelper";
import { attachSelfieReminderStatusMeta } from "../../utils/helper/selfieReminderApprovalStatusHelper";
import {
  listSelfieReminderActionHistory,
  listSelfieReminderActionHistoryForShift,
} from "../../utils/helper/selfieReminderActionHistoryHelper";
import {
  buildShiftActionContextByKeys,
  listShiftActionHistoryGroupedByRequest,
} from "../../utils/helper/attendanceShiftActionHistoryHelper";
import { calculateDistanceInKm } from "../../utils/helper/distanceHelper";
import {
  normalizeCompanyLocalDayEndToStoredInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";
import { verifyAttendanceProfileFace } from "../../utils/helper/attendanceProfileFaceHelper";

const parseTargetType = (raw: unknown): SelfieReminderTargetType | null => {
  const n = Number(raw);
  if (
    [
      SelfieReminderTargetType.GUARD,
      SelfieReminderTargetType.GUARD_GROUP,
      SelfieReminderTargetType.SITE,
      SelfieReminderTargetType.SITES,
    ].includes(n)
  ) {
    return n as SelfieReminderTargetType;
  }
  // Backward compat: body.guardId only
  return null;
};

export const listCheckedInGuardsForReminder = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const guards = await listCheckedInGuardsForSelfieReminder({
      companyId: String(companyId),
      actorUserType: Number(req.user.userType),
      actorId: String(req.user._id),
    });
    return prepareSuccessResponse(StatusCodes.OK, req, res, undefined, guards);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const sendManualSelfieReminder = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    let targetType = parseTargetType(req.body.targetType);
    let targetId = req.body.targetId ? String(req.body.targetId) : null;
    const siteIds = Array.isArray(req.body.siteIds)
      ? req.body.siteIds.map(String)
      : null;
    const guardIds = Array.isArray(req.body.guardIds)
      ? req.body.guardIds.map(String)
      : null;
    const groupIds = Array.isArray(req.body.groupIds)
      ? req.body.groupIds.map(String)
      : null;

    // Legacy single-guard payload
    if (!targetType && req.body.guardId) {
      targetType = SelfieReminderTargetType.GUARD;
      targetId = String(req.body.guardId);
    }

    if (!targetType) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.invalid_target_type",
        StatusCodes.BAD_REQUEST
      );
    }

    const result = await sendSelfieRemindersByTarget({
      companyId: String(companyId),
      senderId: String(req.user._id),
      actorUserType: Number(req.user.userType),
      actorId: String(req.user._id),
      targetType,
      targetId,
      siteIds,
      guardIds,
      groupIds,
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "selfie_reminder.sent_successfully",
      result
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

export const uploadSelfieReminderImage = async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();
    const { selfieReminderId, selfieImage, coordinates, reason } = req.body;
    const trimmedSelfie = String(selfieImage || "").trim();
    const trimmedReason = String(reason || "").trim();
    const hasSelfie = Boolean(trimmedSelfie);
    const hasReason = trimmedReason.length >= 5;
    const longitude = Number(coordinates?.[0]);
    const latitude = Number(coordinates?.[1]);

    if (!selfieReminderId || !mongoose.Types.ObjectId.isValid(selfieReminderId)) {
      return prepareErrorResponse(
        req,
        res,
        "validation.invalid_id",
        StatusCodes.BAD_REQUEST
      );
    }

    const row = await SelfieReminderRequest.findOne({
      _id: selfieReminderId,
      guardId: userId,
      isDeleted: 0,
    });

    if (!row) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.not_found",
        StatusCodes.NOT_FOUND
      );
    }

    if (row.status === SelfieReminderStatus.RESPONDED) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.already_uploaded",
        StatusCodes.BAD_REQUEST
      );
    }

    if (
      row.status === SelfieReminderStatus.REASON_SUBMITTED ||
      row.status === SelfieReminderStatus.RESOLVED ||
      row.status === SelfieReminderStatus.PENDING ||
      row.status === SelfieReminderStatus.MISSED ||
      row.status === SelfieReminderStatus.WARNING
    ) {
      return prepareErrorResponse(
        req,
        res,
        row.status === SelfieReminderStatus.PENDING
          ? "selfie_reminder.not_ready_for_upload"
          : "selfie_reminder.upload_window_expired",
        StatusCodes.BAD_REQUEST
      );
    }

    const now = new Date();
    const firstDeadline = row.deadlineAt ? new Date(row.deadlineAt) : null;

    // Hard deadline: after deadlineAt, mark missed and reject upload (no warning grace).
    if (firstDeadline && now > firstDeadline) {
      if (row.status === SelfieReminderStatus.SENT) {
        row.status = SelfieReminderStatus.MISSED;
        row.actionStatus = SelfieReminderActionStatus.PENDING;
        row.siteStatus = AttendanceApprovalStatus.PENDING;
        row.companyStatus = AttendanceApprovalStatus.PENDING;
        await row.save();
      }
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.upload_window_expired",
        StatusCodes.BAD_REQUEST
      );
    }

    if (row.status !== SelfieReminderStatus.SENT) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.upload_window_expired",
        StatusCodes.BAD_REQUEST
      );
    }

    // After reminder is sent: selfie OR reason — at least one required
    if (!hasSelfie && !hasReason) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.selfie_or_reason_required",
        StatusCodes.BAD_REQUEST
      );
    }

    // Not checked out but shift already ended → block upload (same rule as send).
    if (row.attendanceId) {
      const attendance = await Attendance.findOne({
        _id: row.attendanceId,
        isDeleted: 0,
      })
        .select("checkIn checkOut")
        .lean();
      if (attendance?.checkIn && !attendance.checkOut) {
        const shiftDone = await isSelfieShiftCompleted({
          companyId: row.companyId,
          shiftId: row.shiftId,
          checkIn: attendance.checkIn,
        });
        if (shiftDone) {
          if (row.status === SelfieReminderStatus.SENT) {
            row.status = SelfieReminderStatus.MISSED;
            row.actionStatus = SelfieReminderActionStatus.PENDING;
            row.siteStatus = AttendanceApprovalStatus.PENDING;
            row.companyStatus = AttendanceApprovalStatus.PENDING;
            await row.save();
          }
          return prepareErrorResponse(
            req,
            res,
            "selfie_reminder.shift_already_completed",
            StatusCodes.BAD_REQUEST
          );
        }
      }
    }

    const companyTz = await getCompanyAttendanceTimezone(String(row.companyId));
    const zone = resolveAttendanceZone(companyTz);
    const uploadedAt = moment.tz(zone).utc().toDate();

    // Reason-only path → review queue (SS / company)
    if (!hasSelfie && hasReason) {
      row.guardReason = trimmedReason;
      row.reasonSubmittedAt = uploadedAt;
      row.status = SelfieReminderStatus.REASON_SUBMITTED;
      row.actionStatus = SelfieReminderActionStatus.PENDING;
      row.siteStatus = AttendanceApprovalStatus.PENDING;
      row.companyStatus = AttendanceApprovalStatus.PENDING;
      await row.save();
      await finalizeMissedSelfieRouting(row);

      return prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "selfie_reminder.reason_submitted",
        {
          selfieReminderId: row._id,
          dailyAttendanceId: row.dailyAttendanceId,
          selfieImageUrl: row.selfieImageUrl ?? null,
          selfieUploadedAt: row.selfieUploadedAt ?? null,
          guardReason: row.guardReason ?? null,
          status: row.status,
          actionStatus: row.actionStatus,
        }
      );
    }

    if (
      !Array.isArray(coordinates) ||
      coordinates.length !== 2 ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude)
    ) {
      return prepareErrorResponse(
        req,
        res,
        "validation.coordinates_array_invalid",
        StatusCodes.BAD_REQUEST
      );
    }

    const site = await User.findOne({ _id: row.siteId, isDeleted: 0 })
      .select("location allowedRadius")
      .lean();

    const siteCoordinates = site?.location?.coordinates;
    const siteAllowedRadius = site?.allowedRadius;
    if (
      !siteCoordinates ||
      !Array.isArray(siteCoordinates) ||
      siteCoordinates.length !== 2 ||
      siteAllowedRadius === null ||
      siteAllowedRadius === undefined
    ) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Site_location_or_allowed_radius_not_configured",
        StatusCodes.BAD_REQUEST
      );
    }

    const distanceInKm = calculateDistanceInKm(
      Number(latitude),
      Number(longitude),
      Number(siteCoordinates[1]),
      Number(siteCoordinates[0])
    );

    if (distanceInKm > Number(siteAllowedRadius)) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Not_in_site_location",
        StatusCodes.BAD_REQUEST
      );
    }

    const profileVerification = await verifyAttendanceProfileFace(
      userId,
      trimmedSelfie,
      Number(latitude),
      Number(longitude),
      companyTz,
      "attendance.Profile_image_required_before_checkin"
    );
    if (profileVerification.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        profileVerification.messageKey,
        StatusCodes.BAD_REQUEST
      );
    }

    row.selfieImageUrl = profileVerification.selfie.imageUrl;
    row.selfieLatitude = profileVerification.selfie.latitude;
    row.selfieLongitude = profileVerification.selfie.longitude;
    row.selfieUploadedAt = uploadedAt;
    row.withinGeofence = true;
    if (hasReason) {
      row.guardReason = trimmedReason;
      row.reasonSubmittedAt = uploadedAt;
    }

    // On-time selfie (before deadline) clears the reminder (no review).
    await clearSelfieReminderOnRespond(row);
    await row.save();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "selfie_reminder.uploaded_successfully",
      {
        selfieReminderId: row._id,
        dailyAttendanceId: row.dailyAttendanceId,
        selfieImageUrl: row.selfieImageUrl ?? null,
        selfieUploadedAt: row.selfieUploadedAt ?? null,
        guardReason: row.guardReason ?? null,
        status: row.status,
        actionStatus: row.actionStatus,
      }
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

export const getSelfieReminderActionHistoryHandler = async (
  req: Request,
  res: Response
) => {
  try {
    const companyId = await getCompanyId(req);
    const reminderId = String(req.params.id || "");
    if (!reminderId || !mongoose.Types.ObjectId.isValid(reminderId)) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.not_found",
        StatusCodes.NOT_FOUND
      );
    }

    const reminder = await SelfieReminderRequest.findOne({
      _id: reminderId,
      companyId,
      isDeleted: 0,
    })
      .select(
        "_id guardId siteId schedulingId attendanceId sentAt scheduledAt companyId"
      )
      .lean();

    if (!reminder) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.not_found",
        StatusCodes.NOT_FOUND
      );
    }

    const history = await listSelfieReminderActionHistory({
      selfieReminderId: reminderId,
      companyId: String(companyId),
    });

    let attendanceShiftHistoryByRequest: any[] = [];
    let relatedSelfieHistory: any[] = [];
    let shiftContext: Awaited<ReturnType<typeof buildShiftActionContextByKeys>> | null =
      null;
    const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));
    const zone = resolveAttendanceZone(companyTimezone);
    const dayRef = moment.tz(
      reminder.sentAt || reminder.scheduledAt || new Date(),
      zone
    );
    const startOfDay = dayRef.clone().startOf("day").toDate();
    const endOfDay = dayRef.clone().endOf("day").toDate();

    if (reminder.guardId && reminder.schedulingId) {
      try {
        const guard = await User.findById(reminder.guardId).select("name").lean();
        shiftContext = await buildShiftActionContextByKeys({
          guardId: reminder.guardId,
          schedulingId: reminder.schedulingId,
          companyId: String(companyId),
          startOfDay,
          endOfDay,
          excludeSelfieReminderId: reminderId,
          guardName: guard?.name,
        });
      } catch (error) {
        console.error("Failed to build unified shift context for selfie:", error);
      }

      try {
        attendanceShiftHistoryByRequest = await listShiftActionHistoryGroupedByRequest({
          guardId: reminder.guardId,
          schedulingId: reminder.schedulingId,
          companyId: String(companyId),
          shiftDate: startOfDay,
          endOfDay,
        });
      } catch (error) {
        console.error("Failed to load attendance shift history for selfie:", error);
      }

      try {
        relatedSelfieHistory = await listSelfieReminderActionHistoryForShift({
          companyId: String(companyId),
          guardId: reminder.guardId,
          schedulingId: reminder.schedulingId,
          shiftDate: startOfDay,
          excludeReminderId: reminderId,
        });
      } catch (error) {
        console.error("Failed to load related selfie history:", error);
      }
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "selfie_reminder.action_history_fetched",
      {
        history,
        relatedSelfieHistory,
        attendanceShiftHistoryByRequest,
        shiftContext: shiftContext ?? {
          guardId: reminder.guardId ? String(reminder.guardId) : null,
          siteId: reminder.siteId ? String(reminder.siteId) : null,
          schedulingId: reminder.schedulingId
            ? String(reminder.schedulingId)
            : null,
          attendanceId: reminder.attendanceId
            ? String(reminder.attendanceId)
            : null,
          shiftDate: startOfDay,
          displayableExistingActions: [],
        },
      }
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

export const reviewSelfieReminderHandler = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const reminderId = String(req.params.id || "");
    const decision = Number(req.body.decision);
    const reviewAction =
      req.body.reviewAction !== undefined && req.body.reviewAction !== null
        ? Number(req.body.reviewAction)
        : null;

    if (
      ![
        SelfieReminderReviewDecision.ACCEPTED,
        SelfieReminderReviewDecision.REJECTED,
      ].includes(decision)
    ) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.invalid_review_decision",
        StatusCodes.BAD_REQUEST
      );
    }

    const result = await reviewSelfieReminder({
      reminderId,
      companyId: String(companyId),
      actorId: String(req.user._id),
      actorUserType: Number(req.user.userType),
      decision: decision as SelfieReminderReviewDecision,
      reviewAction: reviewAction as SelfieReminderReviewAction | null,
      reviewNotes: req.body.reviewNotes ? String(req.body.reviewNotes) : null,
      penaltyOptionId: req.body.penaltyOptionId ? String(req.body.penaltyOptionId) : null,
      penaltyAmount:
        req.body.penaltyAmount !== undefined && req.body.penaltyAmount !== null
          ? Number(req.body.penaltyAmount)
          : null,
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "selfie_reminder.reviewed_successfully",
      result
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

export const revokeSelfieReminderHandler = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const { userType, _id: actorId } = req.user as any;

    if (![UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      return prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    const reminderId = String(req.params.id || "");
    if (!reminderId || !mongoose.Types.ObjectId.isValid(reminderId)) {
      return prepareErrorResponse(req, res, "selfie_reminder.not_found", StatusCodes.NOT_FOUND);
    }

    const { revokeReason, attendanceAction } = req.body as {
      revokeReason?: string | null;
      attendanceAction?: "approve" | "keep_previous" | null;
    };

    const result = await revokeSelfieDayFinalAttendanceAction({
      selfieReminderId: reminderId,
      companyId: String(companyId),
      revokedBy: actorId,
      revokedByUserType: userType,
      revokeReason,
      attendanceAction,
    });

    const reminderPayload =
      typeof result.reminder?.toObject === "function"
        ? result.reminder.toObject()
        : result.reminder;
    return prepareSuccessResponse(StatusCodes.OK, req, res, "penalty.revoked", {
      ...reminderPayload,
      isDayFinalAttendanceAction: false,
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

export const listMissedSelfieReminders = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const requestedPage = parseInt(String(req.query.page || ""), 10);
    const requestedLimit = parseInt(String(req.query.limit || ""), 10);
    const hasPagination = requestedPage > 0 && requestedLimit > 0;
    const page = requestedPage || 1;
    const limit = requestedLimit || 10;
    const skip = (page - 1) * limit;
    const siteIdFilter = req.query.siteId ? String(req.query.siteId) : null;
    const guardIdFilter = req.query.guardId ? String(req.query.guardId) : null;
    const assigneeUserTypeRaw = req.query.assigneeUserType
      ? parseInt(String(req.query.assigneeUserType), 10)
      : undefined;
    const assigneeUserTypeFilter =
      assigneeUserTypeRaw === UserType.GUARD ||
      assigneeUserTypeRaw === UserType.SITE_SUPERVISOR
        ? assigneeUserTypeRaw
        : undefined;
    const search = String(req.query.search || "").trim();
    const fromDate = req.query.fromDate ? String(req.query.fromDate) : null;
    const toDate = req.query.toDate ? String(req.query.toDate) : null;
    const listType = String(req.query.listType || "missed").toLowerCase();

    const match: Record<string, any> = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
    };

    if (listType === "sent") {
      // Active sent reminders awaiting on-time selfie
      match.status = SelfieReminderStatus.SENT;
      match.sentAt = { $ne: null };
    } else if (listType === "responded") {
      // On-time selfie before the first deadline (auto-cleared, no review)
      match.status = SelfieReminderStatus.RESPONDED;
    } else if (listType === "review") {
      match.status = SelfieReminderStatus.REASON_SUBMITTED;
      match.actionStatus = SelfieReminderActionStatus.PENDING;
    } else if (listType === "resolved") {
      match.status = SelfieReminderStatus.RESOLVED;
    } else if (listType === "dayfinal") {
      // Penalties / payroll: resolved Absent / Half day / Penalty outcomes
      // (listType is lowercased above — must compare as "dayfinal")
      match.status = SelfieReminderStatus.RESOLVED;
      match.dayFinalRevoked = { $ne: true };
      match.reviewAction = {
        $in: [
          SelfieReminderReviewAction.ABSENT,
          SelfieReminderReviewAction.HALF_DAY,
          SelfieReminderReviewAction.PENALTY,
        ],
      };
    } else if (listType === "all") {
      match.status = {
        $in: [
          SelfieReminderStatus.SENT,
          SelfieReminderStatus.RESPONDED,
          SelfieReminderStatus.REASON_SUBMITTED,
          SelfieReminderStatus.MISSED,
          SelfieReminderStatus.WARNING,
          SelfieReminderStatus.RESOLVED,
        ],
      };
    } else {
      // missed (default) — MISSED + reason-submitted + legacy WARNING (awaiting review)
      match.status = {
        $in: [
          SelfieReminderStatus.MISSED,
          SelfieReminderStatus.REASON_SUBMITTED,
          SelfieReminderStatus.WARNING,
        ],
      };
      match.actionStatus = SelfieReminderActionStatus.PENDING;
    }

    if (
      req.user.userType === UserType.SITE_SUPERVISOR ||
      req.user.userType === UserType.SITE_MANAGEMENT
    ) {
      if (req.user.userType === UserType.SITE_MANAGEMENT) {
        match.siteId = new mongoose.Types.ObjectId(String(req.user._id));
      } else {
        const { getSiteSupervisorAssignedSiteIds } = await import(
          "../../utils/helper/siteSupervisorHelper"
        );
        const siteIds = await getSiteSupervisorAssignedSiteIds(
          String(req.user._id),
          String(companyId)
        );
        match.siteId = { $in: siteIds.map((id) => new mongoose.Types.ObjectId(String(id))) };
      }
    } else if (siteIdFilter && mongoose.Types.ObjectId.isValid(siteIdFilter)) {
      match.siteId = new mongoose.Types.ObjectId(siteIdFilter);
    }

    if (guardIdFilter && mongoose.Types.ObjectId.isValid(guardIdFilter)) {
      match.guardId = new mongoose.Types.ObjectId(guardIdFilter);
    }

    if (fromDate || toDate) {
      const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));
      const dateQuery: Record<string, Date> = {};
      if (fromDate) {
        dateQuery.$gte = normalizeJoinDateToStoredInstant(fromDate, companyTimezone);
      }
      if (toDate) {
        dateQuery.$lte = normalizeCompanyLocalDayEndToStoredInstant(toDate, companyTimezone);
      }

      if (listType === "dayfinal") {
        // Current day-final selfie stamps for this company, matched by attendance day
        // OR reminder activity time (send/review) — payroll was missing revocable rows
        // when only scheduledAt/send-time was used.
        const companyObjectId = new mongoose.Types.ObjectId(String(companyId));
        const [stampedByAttendanceDay, allStampedDailies] = await Promise.all([
          DailyAttendance.find({
            companyId: companyObjectId,
            isDeleted: 0,
            dayFinalActionSelfieReminderId: { $ne: null },
            date: dateQuery,
          })
            .select("dayFinalActionSelfieReminderId")
            .lean(),
          DailyAttendance.find({
            companyId: companyObjectId,
            isDeleted: 0,
            dayFinalActionSelfieReminderId: { $ne: null },
          })
            .select("dayFinalActionSelfieReminderId")
            .lean(),
        ]);

        const allStampedIds = [
          ...new Set(
            allStampedDailies
              .map((d) =>
                d.dayFinalActionSelfieReminderId
                  ? String(d.dayFinalActionSelfieReminderId)
                  : ""
              )
              .filter(Boolean)
          ),
        ];

        const activityMatched =
          allStampedIds.length > 0
            ? await SelfieReminderRequest.find({
                _id: {
                  $in: allStampedIds.map((id) => new mongoose.Types.ObjectId(id)),
                },
                isDeleted: 0,
                $or: [
                  { scheduledAt: dateQuery },
                  { reviewedAt: dateQuery },
                  { sentAt: dateQuery },
                ],
              })
                .select("_id")
                .lean()
            : [];

        const stampedReminderIds = [
          ...new Set([
            ...stampedByAttendanceDay.map((d) =>
              d.dayFinalActionSelfieReminderId
                ? String(d.dayFinalActionSelfieReminderId)
                : ""
            ),
            ...activityMatched.map((r) => String(r._id)),
          ]),
        ]
          .filter(Boolean)
          .map((id) => new mongoose.Types.ObjectId(id));

        match._id = { $in: stampedReminderIds };
      } else {
        // Inbox date filters: match send / schedule / review time in range
        match.$or = [
          { scheduledAt: dateQuery },
          { reviewedAt: dateQuery },
          { sentAt: dateQuery },
        ];
      }
    }

    const pipeline: any[] = [
      { $match: match },
      { $sort: { scheduledAt: -1, createdAt: -1 } },
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "guard",
          pipeline: [{ $project: { name: 1, email: 1, mobile: 1, userType: 1 } }],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "siteId",
          foreignField: "_id",
          as: "site",
          pipeline: [{ $project: { name: 1 } }],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "requestedBy",
          foreignField: "_id",
          as: "requestedByUser",
          pipeline: [{ $project: { name: 1, userType: 1 } }],
        },
      },
      {
        $lookup: {
          from: "shiftings",
          localField: "shiftId",
          foreignField: "_id",
          as: "shift",
          pipeline: [{ $project: { shiftName: 1, startTime: 1, endTime: 1 } }],
        },
      },
      {
        $lookup: {
          from: "penalties",
          localField: "penaltyId",
          foreignField: "_id",
          as: "penalty",
          pipeline: [
            {
              $project: {
                sitePenaltyAmount: 1,
                companyPenaltyAmount: 1,
                penaltyOptionId: 1,
                status: 1,
              },
            },
          ],
        },
      },
      {
        $project: {
          dailyAttendanceId: 1,
          attendanceId: 1,
          guardId: 1,
          siteId: 1,
          schedulingId: 1,
          scheduledAt: 1,
          sentAt: 1,
          deadlineAt: 1,
          warningAt: 1,
          graceDeadlineAt: 1,
          reasonSubmittedAt: 1,
          reviewedAt: 1,
          guardReason: 1,
          reviewDecision: 1,
          reviewAction: 1,
          reviewNotes: 1,
          siteReviewDecision: 1,
          siteReviewAction: 1,
          siteReviewNotes: 1,
          siteStatus: 1,
          companyStatus: 1,
          siteReviewedBy: 1,
          siteReviewedAt: 1,
          companyReviewedBy: 1,
          companyReviewedAt: 1,
          escalatedAt: 1,
          supervisorReviewDeadlineAt: 1,
          requestedByUserType: 1,
          penaltyId: 1,
          dayFinalRevoked: 1,
          dayFinalRevokedAt: 1,
          dayFinalRevokeReason: 1,
          revokeAttendanceAction: 1,
          status: 1,
          actionStatus: 1,
          source: 1,
          requestedBy: 1,
          targetType: 1,
          selfieImageUrl: 1,
          guard: { $arrayElemAt: ["$guard", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          requestedByUser: { $arrayElemAt: ["$requestedByUser", 0] },
          shift: { $arrayElemAt: ["$shift", 0] },
          penalty: { $arrayElemAt: ["$penalty", 0] },
          createdAt: 1,
        },
      },
    ];

    if (assigneeUserTypeFilter != null) {
      pipeline.push({
        $match: { "guard.userType": assigneeUserTypeFilter },
      });
    }

    if (search) {
      pipeline.push({
        $match: {
          "guard.name": { $regex: search, $options: "i" },
        },
      });
    }

    pipeline.push({
      $facet: {
        data: hasPagination ? [{ $skip: skip }, { $limit: limit }] : [],
        total: [{ $count: "count" }],
      },
    });

    const result = await SelfieReminderRequest.aggregate(pipeline);
    const rows = (result[0]?.data || []).map((row: Record<string, unknown>) =>
      attachSelfieReminderStatusMeta(row)
    );
    const reminderIds = rows.map((row: any) => row._id).filter(Boolean);
    const dayFinalSelfieIds = new Set<string>();
    if (reminderIds.length) {
      const stamped = await DailyAttendance.find({
        companyId,
        isDeleted: 0,
        dayFinalActionSelfieReminderId: { $in: reminderIds },
      })
        .select("dayFinalActionSelfieReminderId")
        .lean();
      for (const daily of stamped) {
        if (daily.dayFinalActionSelfieReminderId) {
          dayFinalSelfieIds.add(String(daily.dayFinalActionSelfieReminderId));
        }
      }
    }
    const data = rows.map((row: any) => ({
      ...row,
      isDayFinalAttendanceAction: dayFinalSelfieIds.has(String(row._id)),
    }));

    await attachPreviousDayFinalPreviews({
      rows: data,
      companyId,
      getGuardId: (row) => row.guardId?._id || row.guardId,
      getInstant: (row) => row.scheduledAt || row.reviewedAt || row.createdAt,
      getExclude: (row) => ({
        selfieReminderId: row._id,
        penaltyId: row.penaltyId?._id || row.penaltyId || null,
      }),
    });

    const total = result[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, data, {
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

const fetchMissedSelfieRemindersForExport = async (req: Request): Promise<any[]> => {
  let responseBody: any;
  let responseStatus = StatusCodes.OK;
  const captureRes: any = {
    status(code: number) {
      responseStatus = code;
      return this;
    },
    json(payload: any) {
      responseBody = payload;
      return this;
    },
    send(payload: any) {
      responseBody = payload;
      return this;
    },
  };
  const exportReq = Object.assign(
    Object.create(Object.getPrototypeOf(req)),
    req,
    {
      query: { ...req.query, page: undefined, limit: undefined },
      headers: { ...req.headers, env: "test" },
    }
  ) as Request;

  await listMissedSelfieReminders(exportReq, captureRes);
  if (responseStatus >= StatusCodes.BAD_REQUEST) {
    throw Object.assign(
      new Error(responseBody?.error || "Unable to export missed selfie reminders"),
      { statusCode: responseStatus }
    );
  }
  return Array.isArray(responseBody?.data) ? responseBody.data : [];
};

export const exportMissedSelfieReminders = async (req: Request, res: Response) => {
  try {
    const exportType = Number(req.query.exportType || ExportFormat.EXCEL);
    if (![ExportFormat.EXCEL, ExportFormat.PDF].includes(exportType)) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.export.invalid_export_type",
        StatusCodes.BAD_REQUEST
      );
    }

    const reminders = await fetchMissedSelfieRemindersForExport(req);
    const companyId = await getCompanyId(req);
    const timezone = resolveAttendanceZone(
      await getCompanyAttendanceTimezone(String(companyId))
    );
    const lng = (req.language || req.headers.lang || "en").toString().split("-")[0];
    // Reload locale files so newly added export keys are picked up without a full process restart.
    if (typeof req.i18n?.reloadResources === "function") {
      await req.i18n.reloadResources(lng, "translation");
    }
    const fixedT =
      typeof req.i18n?.getFixedT === "function"
        ? req.i18n.getFixedT(lng, "translation")
        : req.t.bind(req);
    const exportFallbacks: Record<string, string> = {
      "selfie_reminder.export.report_title": "Missed Selfie Actions Report",
      "selfie_reminder.export.date_range_from_till": "from {{from}} to {{to}}",
      "selfie_reminder.export.all_time": "(All Time)",
      "selfie_reminder.export.generated_on": "Report generated on: {{datetime}}",
      "selfie_reminder.export.total_records": "Total records: {{count}}",
      "selfie_reminder.export.id": "ID",
      "selfie_reminder.export.employee": "Employee",
      "selfie_reminder.export.site": "Site Management",
      "selfie_reminder.export.shift": "Shift",
      "selfie_reminder.export.sent_at": "Reminder Sent",
      "selfie_reminder.export.deadline": "Deadline",
      "selfie_reminder.export.status": "Status",
      "selfie_reminder.export.status_pending": "Pending",
      "selfie_reminder.export.no_records": "No missed selfie actions found",
    };
    const t = (key: string, options?: Record<string, unknown>): string => {
      const translated = String(fixedT(key, options as any));
      if (translated && translated !== key) return translated;
      const fallback = exportFallbacks[key];
      if (!fallback) return translated || key;
      return fallback.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
        String(options?.[name] ?? "")
      );
    };
    const formatDateTime = (value: Date | string | undefined) => {
      if (!value) return "-";
      const date = moment(value).tz(timezone);
      return date.isValid()
        ? localizeExportDigits(date.locale(lng).format("DD-MM-YYYY HH:mm"), lng)
        : "-";
    };
    const formatShift = (shift?: { shiftName?: string; startTime?: string; endTime?: string }) => {
      if (!shift?.shiftName) return "-";
      const name = String(shift.shiftName).trim();
      if (shift.startTime && shift.endTime) {
        const timeRange = localizeExportDigits(
          `${shift.startTime} - ${shift.endTime}`,
          lng
        );
        return `${name} (${timeRange})`;
      }
      return name;
    };
    const statusLabel = t("selfie_reminder.export.status_pending");
    const rows = reminders.map((row, index) => ({
      id: localizeExportDigits(index + 1, lng),
      employee: row.guard?.name || "-",
      site: row.site?.name || "-",
      shift: formatShift(row.shift),
      sentAt: formatDateTime(row.sentAt),
      deadline: formatDateTime(row.deadlineAt),
      status: statusLabel,
    }));
    const owner = await User.findById(
      req.user.userType === UserType.SITE_SUPERVISOR ? req.user._id : companyId
    )
      .select("name")
      .lean();
    const companyName = owner?.name || "Company System";
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const dateFilter =
      fromDate && toDate
        ? t("selfie_reminder.export.date_range_from_till", {
            from: localizeExportDigits(
              moment(fromDate).locale(lng).format("DD-MM-YYYY"),
              lng
            ),
            to: localizeExportDigits(
              moment(toDate).locale(lng).format("DD-MM-YYYY"),
              lng
            ),
          })
        : t("selfie_reminder.export.all_time");
    const generatedAt = formatDateTime(new Date());
    const labels = {
      reportTitle: t("selfie_reminder.export.report_title"),
      generatedOn: t("selfie_reminder.export.generated_on", { datetime: generatedAt }),
      totalRecords: t("selfie_reminder.export.total_records", {
        count: localizeExportDigits(rows.length, lng),
      }),
      id: t("selfie_reminder.export.id"),
      employee: t("selfie_reminder.export.employee"),
      site: t("selfie_reminder.export.site"),
      shift: t("selfie_reminder.export.shift"),
      sentAt: t("selfie_reminder.export.sent_at"),
      deadline: t("selfie_reminder.export.deadline"),
      status: t("selfie_reminder.export.status"),
      noRecords: t("selfie_reminder.export.no_records"),
    };
    const headers = [
      labels.id,
      labels.employee,
      labels.site,
      labels.shift,
      labels.sentAt,
      labels.deadline,
      labels.status,
    ];

    if (exportType === ExportFormat.EXCEL) {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(labels.reportTitle);
      [8, 22, 22, 28, 18, 18, 14].forEach((width, index) => {
        sheet.getColumn(index + 1).width = width;
      });
      sheet.addRow([]);
      const companyRow = sheet.addRow([companyName]);
      sheet.mergeCells(companyRow.number, 1, companyRow.number, 7);
      companyRow.getCell(1).font = { bold: true, size: 12 };
      companyRow.getCell(1).alignment = { vertical: "middle", wrapText: false };

      const titleRow = sheet.addRow([`${labels.reportTitle} ${dateFilter}`]);
      sheet.mergeCells(titleRow.number, 1, titleRow.number, 6);
      titleRow.getCell(1).font = { bold: true, size: 10 };
      titleRow.getCell(7).value = labels.totalRecords;
      titleRow.getCell(7).font = { bold: true, size: 10 };
      titleRow.getCell(7).alignment = { horizontal: "right" };

      const generatedRow = sheet.addRow([labels.generatedOn]);
      sheet.mergeCells(generatedRow.number, 1, generatedRow.number, 7);
      generatedRow.getCell(1).font = { size: 9, color: { argb: "FF9CA3AF" } };
      sheet.addRow([]);

      const headerRow = sheet.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.alignment = {
        wrapText: true,
        vertical: "middle",
        horizontal: "center",
      };
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
      });

      if (!rows.length) {
        const emptyRow = sheet.addRow([labels.noRecords]);
        sheet.mergeCells(emptyRow.number, 1, emptyRow.number, 7);
      } else {
        rows.forEach((row) => {
          sheet.addRow([
            row.id,
            row.employee,
            row.site,
            row.shift,
            row.sentAt,
            row.deadline,
            row.status,
          ]);
        });
      }
      sheet.eachRow((row) => {
        if (row.number > headerRow.number) {
          row.alignment = { vertical: "middle", wrapText: true };
        }
      });

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="missed-selfie-actions-report-${exportFileTimestamp()}.xlsx"`
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      return res.status(StatusCodes.OK).send(buffer);
    }

    const html = await ejs.renderFile(
      path.join(__dirname, "../../views/missedSelfieListReport.ejs"),
      {
        rows,
        companyName,
        dateFilter,
        labels,
        isRtl: ["ar", "ur"].includes(lng.split("-")[0].toLowerCase()),
      }
    );
    const browser = await launchPuppeteerBrowser();
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        landscape: true,
        printBackground: true,
      });
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="missed-selfie-actions-report-${exportFileTimestamp()}.pdf"`
      );
      res.setHeader("Content-Type", "application/pdf");
      return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
    } finally {
      await browser.close();
    }
  } catch (error: any) {
    console.error("Export missed selfie reminders error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};
