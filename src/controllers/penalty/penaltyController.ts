import { Request, Response } from "express";
import { exportFileTimestamp } from "../../utils/helper/exportLanguageHelper";
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import path from "path";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import { Penalty } from "../../models/penaltyModel";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { Salary } from "../../models/salaryModel";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import {
  ExportFormat,
  UserType,
  PenaltyStatus,
  PenaltySource,
  NotificationType,
} from "../../utils/enum";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { sendNotificationToCompanyAndSupervisors } from "../../utils/helper/notificationHelper";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  companyLocalDayBoundsFromInstant,
  normalizeCompanyLocalDayEndToStoredInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";
import {
  assertPenaltyAmountWithinSalaryLimit,
  getPenaltySalaryLimit,
} from "../../utils/helper/penaltySalaryLimitHelper";
import { computeMonthlyNetPay } from "../../utils/helper/payrollHelper";
import {
  applyIncompleteTaskPenaltyOnTask,
} from "../../utils/helper/incompleteTaskPenaltyHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { PenaltyOption } from "../../models/penaltyOptionModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import {
  approveAttendanceAfterPenaltyRevoke,
  isPenaltyDayFinalAttendanceAction,
} from "../../utils/helper/dayFinalActionHelper";
import {
  attachPreviousDayFinalPreviews,
  resolvePreviousDayFinalPreview,
  restorePreviousDayFinalAfterRevoke,
} from "../../utils/helper/dayFinalRestoreHelper";

/** Site portal login or site supervisor — scoped by siteManagementId. */
const isSitePenaltyActor = (userType: UserType) =>
  userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR;

const normalizeAssigneeUserType = (value: unknown): number => {
  const n = Number(value);
  if (n === UserType.SITE_SUPERVISOR) return UserType.SITE_SUPERVISOR;
  return UserType.GUARD;
};

async function mapDayFinalAttendanceFlags(
  penaltyIds: mongoose.Types.ObjectId[]
): Promise<Set<string>> {
  if (!penaltyIds.length) return new Set();
  const linked = await DailyAttendance.find({
    dayFinalActionPenaltyId: { $in: penaltyIds },
    isDeleted: 0,
  })
    .select("dayFinalActionPenaltyId")
    .lean();
  return new Set(
    linked
      .map((row: any) => String(row.dayFinalActionPenaltyId))
      .filter(Boolean)
  );
}

const resolvePenaltySalaryMonthYear = (penaltyDate: Date, timezone: string) => {
  const zone = resolveAttendanceZone(timezone);
  const local = moment.tz(penaltyDate, zone);
  return {
    month: local.month() + 1,
    year: local.year(),
  };
};

const isOtherPenaltyOptionTitle = (title: any): boolean => {
  const en = typeof title === "object" && title ? String(title.en || "") : String(title || "");
  return /^others?$/i.test(en.trim());
};

const parseGeoPoint = (
  latitude: unknown,
  longitude: unknown
): { type: "Point"; coordinates: [number, number] } | null => {
  if (latitude == null || longitude == null) return null;
  if (typeof latitude === "string" && latitude.trim() === "") return null;
  if (typeof longitude === "string" && longitude.trim() === "") return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { type: "Point", coordinates: [lng, lat] };
};

// POST /penalties
export const createPenalty = async (req: Request, res: Response) => {
  try {
    const {
      guardId,
      comments,
      penaltyAmount,
      penaltyOptionId,
      inspectionId,
      date,
      scheduledTaskId,
      attachments,
      latitude,
      longitude,
    } = req.body;
    const assigneeUserType = normalizeAssigneeUserType(req.body.assigneeUserType);
    const loggedInUser = req.user;

    const penaltyOption = await PenaltyOption.findOne({
      _id: penaltyOptionId,
      isActive: 1,
    });
    if (!penaltyOption) {
      return await prepareErrorResponse(
        req,
        res,
        "penalty.penalty_option_not_found",
        StatusCodes.BAD_REQUEST
      );
    }

    const hasPresetAmount =
      penaltyOption.amount != null && Number(penaltyOption.amount) > 0;
    const sitePenaltyAmount =
      penaltyAmount != null && !Number.isNaN(Number(penaltyAmount)) && Number(penaltyAmount) > 0
        ? Number(penaltyAmount)
        : hasPresetAmount
          ? Number(penaltyOption.amount)
          : 0;

    if (!sitePenaltyAmount || sitePenaltyAmount <= 0) {
      return await prepareErrorResponse(
        req,
        res,
        "penalty.amount_must_be_positive",
        StatusCodes.BAD_REQUEST
      );
    }

    const isOtherOption = isOtherPenaltyOptionTitle(penaltyOption.title);
    const trimmedComments = String(comments || "").trim();
    if (isOtherOption && trimmedComments.length < 5) {
      return await prepareErrorResponse(
        req,
        res,
        "penalty.comments_min_length",
        StatusCodes.BAD_REQUEST
      );
    }

    const subjectUser = await User.findOne({
      _id: guardId,
      userType: assigneeUserType,
      isDeleted: 0,
    });
    if (!subjectUser) {
      return await prepareErrorResponse(req, res, "user.user_not_found", StatusCodes.NOT_FOUND);
    }

    const resolvedCompanyId = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(String(resolvedCompanyId));
    const attendanceZone = resolveAttendanceZone(companyTimezone);
    let siteManagementId: any = null;
    const requestedSiteId =
      req.body.siteManagementId || req.body.siteId
        ? String(req.body.siteManagementId || req.body.siteId)
        : "";

    if (assigneeUserType === UserType.SITE_SUPERVISOR) {
      const ssProfile = await SiteSupervisor.findOne({ user: guardId }).lean();
      if (!ssProfile) {
        return await prepareErrorResponse(req, res, "user.user_not_found", StatusCodes.NOT_FOUND);
      }
      const assignedSiteIds = (ssProfile.siteManagementIds || []).map((id: any) => String(id));
      if (!assignedSiteIds.length) {
        return await prepareErrorResponse(
          req,
          res,
          "guard.guard_not_assigned_to_any_site",
          StatusCodes.BAD_REQUEST
        );
      }

      if (loggedInUser.userType === UserType.SITE_MANAGEMENT) {
        siteManagementId = loggedInUser._id;
        if (!assignedSiteIds.includes(String(loggedInUser._id))) {
          return await prepareErrorResponse(
            req,
            res,
            "auth.guard_not_assigned_to_site",
            StatusCodes.FORBIDDEN
          );
        }
      } else if (loggedInUser.userType === UserType.SITE_SUPERVISOR) {
        // Site supervisors issue penalties to employees only.
        return await prepareErrorResponse(req, res, "auth.unauthorized", StatusCodes.FORBIDDEN);
      } else {
        if (requestedSiteId && assignedSiteIds.includes(requestedSiteId)) {
          siteManagementId = new mongoose.Types.ObjectId(requestedSiteId);
        } else {
          siteManagementId = new mongoose.Types.ObjectId(assignedSiteIds[0]);
        }
      }
    } else {
      const guardProfile = await Guard.findOne({ user: guardId });
      if (!guardProfile) {
        return await prepareErrorResponse(req, res, "guard.guard_not_found", StatusCodes.NOT_FOUND);
      }

      // Site Management is the site account; supervisor must own the guard's site.
      if (loggedInUser.userType === UserType.SITE_MANAGEMENT) {
        siteManagementId = loggedInUser._id;
        if (String(guardProfile.siteManagementId) !== String(loggedInUser._id)) {
          return await prepareErrorResponse(
            req,
            res,
            "auth.guard_not_assigned_to_site",
            StatusCodes.FORBIDDEN
          );
        }
      } else if (loggedInUser.userType === UserType.SITE_SUPERVISOR) {
        siteManagementId = guardProfile.siteManagementId;
        if (!siteManagementId) {
          return await prepareErrorResponse(
            req,
            res,
            "guard.guard_not_assigned_to_any_site",
            StatusCodes.BAD_REQUEST
          );
        }
        const allowedSiteIds = await getSiteSupervisorAssignedSiteIds(
          loggedInUser._id,
          resolvedCompanyId
        );
        if (!allowedSiteIds.some((id) => String(id) === String(siteManagementId))) {
          return await prepareErrorResponse(
            req,
            res,
            "auth.guard_not_assigned_to_site",
            StatusCodes.FORBIDDEN
          );
        }
      } else {
        siteManagementId = guardProfile.siteManagementId;
      }
    }

    if (!siteManagementId) {
      return await prepareErrorResponse(req, res, "guard.guard_not_assigned_to_any_site", StatusCodes.BAD_REQUEST);
    }

    let linkedScheduledTask: any = null;
    if (scheduledTaskId) {
      if (
        assigneeUserType !== UserType.GUARD &&
        assigneeUserType !== UserType.SITE_SUPERVISOR
      ) {
        return await prepareErrorResponse(
          req,
          res,
          "task.Scheduled_Task_Not_found",
          StatusCodes.BAD_REQUEST
        );
      }
      linkedScheduledTask = await ScheduledTask.findOne({
        _id: scheduledTaskId,
        isDeleted: 0,
        userType: assigneeUserType,
        ...(assigneeUserType === UserType.SITE_SUPERVISOR
          ? { siteSupervisorId: guardId }
          : { guardId }),
      });
      if (!linkedScheduledTask) {
        return await prepareErrorResponse(req, res, "task.Scheduled_Task_Not_found", StatusCodes.NOT_FOUND);
      }

      // Incomplete-task penalties are stored on the ScheduledTask only — never in the Penalty module.
      try {
        const result = await applyIncompleteTaskPenaltyOnTask({
          scheduledTask: linkedScheduledTask,
          companyId: String(resolvedCompanyId),
          decidedBy: String(loggedInUser._id),
          amount: Number(sitePenaltyAmount),
          comments: trimmedComments,
          timezone: companyTimezone,
        });
        return await prepareSuccessResponse(
          StatusCodes.CREATED,
          req,
          res,
          "penalty.created",
          {
            scheduledTaskId: result.scheduledTaskId,
            incompletePenaltyDecision: 1,
            incompletePenaltyAmount: result.amount,
            incompletePenaltyComments: trimmedComments,
            storedOnTask: true,
          }
        );
      } catch (err: any) {
        return await prepareErrorResponse(
          req,
          res,
          err?.message || "penalty.already_decided_for_task",
          err?.statusCode || StatusCodes.BAD_REQUEST
        );
      }
    }

    const penaltyDateYmd = date
      ? String(date).trim()
      : moment.tz(attendanceZone).format("YYYY-MM-DD");
    const selectedDay = moment.tz(penaltyDateYmd, "YYYY-MM-DD", attendanceZone).startOf("day");
    if (!selectedDay.isValid()) {
      return await prepareErrorResponse(req, res, "penalty.date_invalid", StatusCodes.BAD_REQUEST);
    }
    const today = moment.tz(attendanceZone).startOf("day");
    const minAllowedDay = moment.tz(attendanceZone).subtract(1, "month").startOf("month");
    if (selectedDay.isAfter(today, "day")) {
      return await prepareErrorResponse(
        req,
        res,
        "penalty.future_date_not_allowed",
        StatusCodes.BAD_REQUEST
      );
    }
    if (selectedDay.isBefore(minAllowedDay, "day")) {
      return await prepareErrorResponse(
        req,
        res,
        "penalty.date_out_of_allowed_range",
        StatusCodes.BAD_REQUEST
      );
    }

    const penaltyDate = normalizeJoinDateToStoredInstant(penaltyDateYmd, companyTimezone);

    await assertPenaltyAmountWithinSalaryLimit(
      guardId,
      String(resolvedCompanyId),
      penaltyDate,
      Number(sitePenaltyAmount)
    );

    const isAutoApproved = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(loggedInUser.userType);
    const status = isAutoApproved ? PenaltyStatus.APPROVED : PenaltyStatus.PENDING;
    const companyPenaltyAmount = isAutoApproved ? sitePenaltyAmount : null;
    const actionBy = isAutoApproved ? loggedInUser._id : null;
    const actionAt = isAutoApproved ? new Date() : null;

    if (isAutoApproved) {
      const { month, year } = resolvePenaltySalaryMonthYear(penaltyDate, companyTimezone);

      let salary = await Salary.findOne({
        assigneeId: guardId,
        company: resolvedCompanyId,
        month,
        year,
        isDeleted: 0,
      });

      if (salary && salary.isSalaryGiven) {
        return await prepareErrorResponse(req, res, "penalty.cannot_review_released_salary", StatusCodes.BAD_REQUEST);
      }

      if (!salary) {
        salary = await Salary.create({
          assigneeId: guardId,
          company: resolvedCompanyId,
          month,
          year,
          penaltyDeductions: sitePenaltyAmount,
          isPenaltyUpdate: true,
          isSalaryGiven: false,
        });
      } else {
        salary.penaltyDeductions = Number(((salary.penaltyDeductions ?? 0) + sitePenaltyAmount).toFixed(2));
        salary.isPenaltyUpdate = true;
        await salary.save();
      }
    }

    const normalizedAttachments = Array.isArray(attachments)
      ? attachments
          .filter((item: any) => item?.path && item?.name)
          .slice(0, 5)
          .map((item: any) => ({
            name: String(item.name),
            path: String(item.path),
            size: item.size != null ? Number(item.size) : null,
            type: item.type != null ? String(item.type) : null,
            thumbnail: item.thumbnail ? String(item.thumbnail) : null,
          }))
      : [];

    const penalty = new Penalty({
      guardId,
      assigneeUserType,
      companyId: resolvedCompanyId,
      siteManagementId,
      inspectionId: inspectionId || undefined,
      source: inspectionId ? PenaltySource.INSPECTION : PenaltySource.MANUAL,
      comments: trimmedComments,
      penaltyOptionId: penaltyOption._id,
      sitePenaltyAmount,
      companyPenaltyAmount,
      status,
      actionBy,
      actionAt,
      createdBy: loggedInUser._id,
      date: penaltyDate,
      attachments: normalizedAttachments,
      location: parseGeoPoint(latitude, longitude),
    });

    await penalty.save();

    // Send notifications
    if (!isAutoApproved) {
      // Send notification to Company and other supervisors of the company
      try {
        await sendNotificationToCompanyAndSupervisors(
          String(resolvedCompanyId),
          {
            senderId: loggedInUser._id,
            notificationType: NotificationType.PENALTY_ISSUED,
            guardId: penalty.guardId,
            siteManagementId: penalty.siteManagementId,
            siteSupervisorId:
              loggedInUser.userType === UserType.SITE_SUPERVISOR
                ? loggedInUser._id
                : undefined,
            penaltyId: penalty._id,
            guardName: subjectUser.name,
            sitePenaltyAmount: penalty.sitePenaltyAmount,
          },
          "penalty"
        );
      } catch (notifError) {
        console.error("Failed to send penalty issue notification:", notifError);
      }
    }

    return await prepareSuccessResponse(
      StatusCodes.CREATED,
      req,
      res,
      "penalty.created",
      penalty
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// GET /penalties
export const getPenalties = async (req: Request, res: Response) => {
  try {
    const loggedInUser = req.user;
    const resolvedCompanyId = await getCompanyId(req);

    const requestedPage = parseInt(req.query.page as string);
    const requestedLimit = parseInt(req.query.limit as string);
    const hasPagination = requestedPage > 0 && requestedLimit > 0;
    const page = requestedPage || 1;
    const limit = requestedLimit || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();
    const status = req.query.status as string;
    const guardId = req.query.guardId as string;
    const siteId = req.query.siteId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const assigneeUserTypeRaw = req.query.assigneeUserType as string;
    const sourceParam = String(req.query.source || "")
      .trim()
      .toLowerCase();

    const query: any = {
      // Hide legacy task-linked Penalty rows (field removed from schema; may still exist in DB).
      scheduledTaskId: { $not: { $type: "objectId" } },
    };

    let assigneeUserTypeFilter: number | null = null;
    if (
      assigneeUserTypeRaw !== undefined &&
      assigneeUserTypeRaw !== null &&
      String(assigneeUserTypeRaw).trim() !== "" &&
      !isNaN(parseInt(String(assigneeUserTypeRaw), 10))
    ) {
      const assigneeUserType = parseInt(String(assigneeUserTypeRaw), 10);
      if (assigneeUserType === UserType.SITE_SUPERVISOR) {
        assigneeUserTypeFilter = UserType.SITE_SUPERVISOR;
        // Accept numeric or string-stored assigneeUserType (legacy rows).
        if (!query.$and) query.$and = [];
        query.$and.push({
          $or: [
            { assigneeUserType: UserType.SITE_SUPERVISOR },
            { assigneeUserType: String(UserType.SITE_SUPERVISOR) },
          ],
        });
      } else if (assigneeUserType === UserType.GUARD) {
        assigneeUserTypeFilter = UserType.GUARD;
        // Legacy rows may omit assigneeUserType; treat missing as Employee
        if (!query.$and) query.$and = [];
        query.$and.push({
          $or: [
            { assigneeUserType: { $exists: false } },
            { assigneeUserType: null },
            { assigneeUserType: UserType.GUARD },
            { assigneeUserType: String(UserType.GUARD) },
          ],
        });
      }
    }

    // Selfie vs standard penalty lists (include legacy selfie rows via reminder.penaltyId)
    const selfieLinkedIds = await SelfieReminderRequest.distinct("penaltyId", {
      companyId: resolvedCompanyId,
      isDeleted: 0,
      penaltyId: { $ne: null },
    });
    const selfieIdList = (selfieLinkedIds || []).filter(Boolean);

    if (
      sourceParam === "selfie" ||
      sourceParam === String(PenaltySource.SELFIE_REMINDER)
    ) {
      query.$or = [
        { source: PenaltySource.SELFIE_REMINDER },
        ...(selfieIdList.length ? [{ _id: { $in: selfieIdList } }] : []),
      ];
    } else {
      // Default / standard: exclude selfie-origin penalties
      query.source = { $ne: PenaltySource.SELFIE_REMINDER };
      if (selfieIdList.length) {
        query._id = { $nin: selfieIdList };
      }
    }

    // Apply role-based scoping
    if (loggedInUser.userType === UserType.GUARD) {
      query.guardId = loggedInUser._id;
    } else if (loggedInUser.userType === UserType.SITE_MANAGEMENT) {
      query.siteManagementId = loggedInUser._id;
    } else if (loggedInUser.userType === UserType.SITE_SUPERVISOR) {
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
        loggedInUser._id,
        resolvedCompanyId
      );
      query.siteManagementId = { $in: assignedSiteIds };
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(loggedInUser.userType)) {
      query.companyId = resolvedCompanyId;
    }

    // Apply filters. Payroll review sends PENDING,APPROVED.
    if (status) {
      const statusTokens = String(status)
        .split(",")
        .map((token) => token.trim())
        .filter(Boolean);
      const resolvedStatuses = statusTokens
        .map((token) => {
          if (!isNaN(Number(token))) return Number(token);
          if (token === "PENDING") return PenaltyStatus.PENDING;
          if (token === "APPROVED") return PenaltyStatus.APPROVED;
          if (token === "REJECTED") return PenaltyStatus.REJECTED;
          if (token === "REVOKED") return PenaltyStatus.REVOKED;
          return null;
        })
        .filter((value): value is PenaltyStatus => value != null);
      if (resolvedStatuses.length === 1) {
        query.status = resolvedStatuses[0];
      } else if (resolvedStatuses.length > 1) {
        query.status = { $in: resolvedStatuses };
      }
    }

    if (
      loggedInUser.userType !== UserType.GUARD &&
      guardId &&
      mongoose.Types.ObjectId.isValid(guardId)
    ) {
      query.guardId = new mongoose.Types.ObjectId(guardId);
    }

    // Company filters: Site Management and/or Site Supervisor (assigned sites).
    const siteFilterId = (req.query.siteManagementId as string) || siteId;
    const siteSupervisorIdParam = (req.query.siteSupervisorId as string)?.trim();
    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(loggedInUser.userType)) {
      let supervisorSiteIds: mongoose.Types.ObjectId[] | null = null;
      if (siteSupervisorIdParam && mongoose.Types.ObjectId.isValid(siteSupervisorIdParam)) {
        const supervisorUser = await User.findOne({
          _id: new mongoose.Types.ObjectId(siteSupervisorIdParam),
          userType: UserType.SITE_SUPERVISOR,
          companyId: resolvedCompanyId,
          isDeleted: 0,
        })
          .select("_id")
          .lean();
        if (supervisorUser) {
          supervisorSiteIds = await getSiteSupervisorAssignedSiteIds(
            supervisorUser._id,
            resolvedCompanyId
          );
        } else {
          supervisorSiteIds = [];
        }
      }

      if (
        siteFilterId &&
        mongoose.Types.ObjectId.isValid(siteFilterId)
      ) {
        const siteManagement = await User.findOne({
          _id: new mongoose.Types.ObjectId(siteFilterId),
          userType: UserType.SITE_MANAGEMENT,
          companyId: resolvedCompanyId,
          isDeleted: 0,
        })
          .select("_id")
          .lean();
        if (!siteManagement) {
          query.siteManagementId = { $in: [] };
        } else if (
          supervisorSiteIds &&
          !supervisorSiteIds.some((id) => String(id) === String(siteManagement._id))
        ) {
          query.siteManagementId = { $in: [] };
        } else {
          query.siteManagementId = siteManagement._id;
        }
      } else if (supervisorSiteIds) {
        query.siteManagementId = { $in: supervisorSiteIds };
      }
    }

    if (fromDate || toDate) {
      const companyTimezone = await getCompanyAttendanceTimezone(String(resolvedCompanyId));
      const dateQuery: any = {};
      if (fromDate) {
        dateQuery.$gte = normalizeJoinDateToStoredInstant(fromDate, companyTimezone);
      }
      if (toDate) {
        dateQuery.$lte = normalizeCompanyLocalDayEndToStoredInstant(toDate, companyTimezone);
      }
      if (!query.$and) query.$and = [];
      // Include rows whose penalty `date` OR `createdAt` falls in the payroll month.
      // (Some rows have a salary `date` outside the selected month but were created in-month.)
      query.$and.push({
        $or: [{ date: dateQuery }, { createdAt: dateQuery }],
      });
    }

    // Optional text search on guard name, site name, and comments.
    // A guard only searches within their own penalties.
    if (search && loggedInUser.userType === UserType.GUARD) {
      query.comments = { $regex: search, $options: "i" };
    } else if (search) {
      const companyObjectId = new mongoose.Types.ObjectId(String(resolvedCompanyId));

      const assigneeNameTypes =
        assigneeUserTypeFilter === UserType.SITE_SUPERVISOR
          ? [UserType.SITE_SUPERVISOR]
          : assigneeUserTypeFilter === UserType.GUARD
            ? [UserType.GUARD]
            : [UserType.GUARD, UserType.SITE_SUPERVISOR];

      const matchingAssignees = await User.find({
        userType: { $in: assigneeNameTypes },
        isDeleted: 0,
        companyId: companyObjectId,
        name: { $regex: search, $options: "i" },
      }).select("_id").lean();

      const matchingSites = await User.find({
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
        companyId: companyObjectId,
        name: { $regex: search, $options: "i" },
      }).select("_id").lean();

      const assigneeIds = matchingAssignees.map((g) => g._id);
      const siteIds = matchingSites.map((s) => s._id);

      if (!query.$and) query.$and = [];
      query.$and.push({
        $or: [
          { guardId: { $in: assigneeIds } },
          { siteManagementId: { $in: siteIds } },
          { comments: { $regex: search, $options: "i" } },
        ],
      });
    }

    let penaltyQuery = Penalty.find(query)
        .populate({ path: "guardId", select: "name email mobile profileImage" })
        .populate({ path: "siteManagementId", select: "name email" })
        .populate({ path: "companyId", select: "name companyName" })
        .populate({ path: "actionBy", select: "name" })
        .populate({ path: "createdBy", select: "name" })
        .populate({ path: "penaltyOptionId", select: "title amount" })
        .sort({ createdAt: -1 });
    if (hasPagination) {
      penaltyQuery = penaltyQuery.skip(skip).limit(limit);
    }
    const [penalties, total] = await Promise.all([
      penaltyQuery.lean(),
      Penalty.countDocuments(query),
    ]);

    const dayFinalPenaltyIds = await mapDayFinalAttendanceFlags(
      penalties.map((item: any) => item._id)
    );

    const formattedPenalties = penalties.map((item: any) => ({
      ...item,
      guardName: item.guardId?.name || null,
      siteName: item.siteManagementId?.name || null,
      companyName: item.companyId?.companyName || item.companyId?.name || null,
      actionByName: item.actionBy?.name || null,
      createdByName: item.createdBy?.name || item.siteManagementId?.name || null,
      isDayFinalAttendanceAction: dayFinalPenaltyIds.has(String(item._id)),
    }));

    await attachPreviousDayFinalPreviews({
      rows: formattedPenalties,
      companyId: resolvedCompanyId,
      getGuardId: (row) => row.guardId?._id || row.guardId,
      getInstant: (row) => row.date || row.createdAt,
      getExclude: (row) => ({
        penaltyId: row._id,
        selfieReminderId: row.selfieReminderId?._id || row.selfieReminderId || null,
      }),
    });

    const meta = {
      total,
      page,
      limit,
    };

    return await preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      formattedPenalties,
      meta
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const fetchPenaltiesForExport = async (req: Request): Promise<any[]> => {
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

  await getPenalties(exportReq, captureRes);
  if (responseStatus >= StatusCodes.BAD_REQUEST) {
    throw Object.assign(new Error(responseBody?.error || "Unable to export penalties"), {
      statusCode: responseStatus,
    });
  }
  return Array.isArray(responseBody?.data) ? responseBody.data : [];
};

export const exportPenalties = async (req: Request, res: Response) => {
  try {
    const exportType = Number(req.query.exportType || ExportFormat.EXCEL);
    if (![ExportFormat.EXCEL, ExportFormat.PDF].includes(exportType)) {
      return prepareErrorResponse(
        req,
        res,
        "penalty.export.invalid_export_type",
        StatusCodes.BAD_REQUEST
      );
    }

    const penalties = await fetchPenaltiesForExport(req);
    const companyId = await getCompanyId(req);
    const timezone = resolveAttendanceZone(
      await getCompanyAttendanceTimezone(String(companyId))
    );
    const lng = (req.language || req.headers.lang || "en").toString();
    const t = (key: string, options?: Record<string, unknown>): string =>
      String(req.t(key, options as any));
    const formatDate = (value: Date | string | undefined, withTime = false) => {
      if (!value) return "-";
      const date = moment(value).tz(timezone);
      return date.isValid()
        ? localizeExportDigits(
            date.locale(lng).format(withTime ? "DD-MM-YYYY HH:mm" : "DD-MM-YYYY"),
            lng
          )
        : "-";
    };
    const formatAmount = (value: number | null | undefined) => {
      if (value === null || value === undefined) return "-";
      const amount = Number(value);
      return localizeExportDigits(
        Number.isInteger(amount) ? amount.toFixed(0) : amount.toFixed(2),
        lng
      );
    };
    const statusLabel = (status: number) => {
      if (status === PenaltyStatus.APPROVED) return t("penalty.export.approved");
      if (status === PenaltyStatus.REJECTED) return t("penalty.export.rejected");
      if (status === PenaltyStatus.REVOKED) return t("penalty.export.revoked");
      return t("penalty.export.pending");
    };
    const rows = penalties.map((penalty, index) => ({
      id: localizeExportDigits(index + 1, lng),
      employee: penalty.guardName || "-",
      site: penalty.siteName || "-",
      createdBy: penalty.createdByName || "-",
      comments: penalty.comments || "-",
      siteAmount: formatAmount(penalty.sitePenaltyAmount),
      companyAmount: formatAmount(penalty.companyPenaltyAmount),
      status: statusLabel(Number(penalty.status)),
      date: formatDate(penalty.date || penalty.createdAt),
      createdDate: formatDate(penalty.createdAt, true),
    }));
    const owner = await User.findById(
      isSitePenaltyActor(req.user.userType) ? req.user._id : companyId
    )
      .select("name")
      .lean();
    const companyName = owner?.name || "Company System";
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const dateFilter =
      fromDate && toDate
        ? t("penalty.export.date_range_from_till", {
            from: localizeExportDigits(
              moment(fromDate).locale(lng).format("DD-MM-YYYY"),
              lng
            ),
            to: localizeExportDigits(
              moment(toDate).locale(lng).format("DD-MM-YYYY"),
              lng
            ),
          })
        : t("penalty.export.all_time");
    const generatedAt = formatDate(new Date(), true);
    const labels = {
      reportTitle: t("penalty.export.report_title"),
      generatedOn: t("penalty.export.generated_on", { datetime: generatedAt }),
      totalRecords: t("penalty.export.total_records", {
        count: localizeExportDigits(rows.length, lng),
      }),
      id: t("penalty.export.id"),
      employee: t("penalty.export.employee"),
      site: (() => {
        const value = t("penalty.export.site");
        return !value || value === "penalty.export.site" ? "Site Management" : value;
      })(),
      createdBy: t("penalty.export.created_by"),
      comments: t("penalty.export.comments"),
      siteAmount: (() => {
        const value = t("penalty.export.site_amount");
        return !value || value === "penalty.export.site_amount"
          ? "Penalty Amount"
          : value;
      })(),
      companyAmount: t("penalty.export.company_amount"),
      status: t("penalty.export.status"),
      date: t("penalty.export.date"),
      createdDate: t("penalty.export.created_date"),
      noRecords: t("penalty.export.no_records"),
    };
    const headers = [
      labels.id,
      labels.employee,
      labels.site,
      labels.createdBy,
      labels.comments,
      labels.siteAmount,
      labels.companyAmount,
      labels.status,
      labels.date,
      labels.createdDate,
    ];

    if (exportType === ExportFormat.EXCEL) {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(labels.reportTitle);
      [8, 22, 22, 22, 34, 16, 18, 14, 14, 20].forEach((width, index) => {
        sheet.getColumn(index + 1).width = width;
      });
      sheet.addRow([]);
      const companyRow = sheet.addRow([companyName]);
      sheet.mergeCells(companyRow.number, 1, companyRow.number, 10);
      companyRow.getCell(1).font = { bold: true, size: 12 };
      companyRow.getCell(1).alignment = { vertical: "middle", wrapText: false };

      const titleRow = sheet.addRow([`${labels.reportTitle} ${dateFilter}`]);
      sheet.mergeCells(titleRow.number, 1, titleRow.number, 9);
      titleRow.getCell(1).font = { bold: true, size: 10 };
      titleRow.getCell(10).value = labels.totalRecords;
      titleRow.getCell(10).font = { bold: true, size: 10 };
      titleRow.getCell(10).alignment = { horizontal: "right" };

      const generatedRow = sheet.addRow([labels.generatedOn]);
      sheet.mergeCells(generatedRow.number, 1, generatedRow.number, 10);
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
        sheet.mergeCells(emptyRow.number, 1, emptyRow.number, 10);
      } else {
        rows.forEach((row) => {
          sheet.addRow([
            row.id,
            row.employee,
            row.site,
            row.createdBy,
            row.comments,
            row.siteAmount,
            row.companyAmount,
            row.status,
            row.date,
            row.createdDate,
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
        `attachment; filename="penalty-list-report-${exportFileTimestamp()}.xlsx"`
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      return res.status(StatusCodes.OK).send(buffer);
    }

    const html = await ejs.renderFile(
      path.join(__dirname, "../../views/penaltyListReport.ejs"),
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
        `attachment; filename="penalty-list-report-${exportFileTimestamp()}.pdf"`
      );
      res.setHeader("Content-Type", "application/pdf");
      return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
    } finally {
      await browser.close();
    }
  } catch (error: any) {
    console.error("Export penalties error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// GET /penalties/:id
export const getPenaltyById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as any;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return await prepareErrorResponse(req, res, "penalty.not_found", StatusCodes.BAD_REQUEST);
    }

    const penalty = (await Penalty.findById(id)
      .populate({ path: "guardId", select: "name email mobile profileImage" })
      .populate({ path: "siteManagementId", select: "name email" })
      .populate({ path: "companyId", select: "name companyName" })
      .populate({ path: "actionBy", select: "name" })
      .populate({ path: "createdBy", select: "name" })
      .populate({ path: "penaltyOptionId", select: "title amount" })
      .lean()) as any;

    if (!penalty) {
      return await prepareErrorResponse(req, res, "penalty.not_found", StatusCodes.NOT_FOUND);
    }

    // Role-based authorization check
    const loggedInUser = req.user;
    const resolvedCompanyId = await getCompanyId(req);
    if (loggedInUser.userType === UserType.GUARD && String(penalty.guardId?._id) !== String(loggedInUser._id)) {
      return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }
    if (loggedInUser.userType === UserType.SITE_MANAGEMENT) {
      const penaltySiteId = String(penalty.siteManagementId?._id || penalty.siteManagementId);
      if (penaltySiteId !== String(loggedInUser._id)) {
        return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
      }
    } else if (loggedInUser.userType === UserType.SITE_SUPERVISOR) {
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
        loggedInUser._id,
        resolvedCompanyId
      );
      const penaltySiteId = String(penalty.siteManagementId?._id || penalty.siteManagementId);
      if (!assignedSiteIds.some((id) => String(id) === penaltySiteId)) {
        return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
      }
    }
    if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(loggedInUser.userType) && String(penalty.companyId?._id) !== String(resolvedCompanyId)) {
      return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    const isDayFinalAttendanceAction = await isPenaltyDayFinalAttendanceAction(penalty._id);
    let previousPreview = {
      hasPreviousDayFinalAction: false,
      previousDayFinalActionLabel: null as string | null,
      previousDayFinalRejectionActionType: null as number | null,
      previousDayFinalPenaltyAmount: null as number | null,
      previousDayFinalSource: null as string | null,
    };
    if (isDayFinalAttendanceAction) {
      const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
        penalty.companyId?._id || penalty.companyId || resolvedCompanyId,
        penalty.date || penalty.createdAt || new Date()
      );
      previousPreview = await resolvePreviousDayFinalPreview({
        guardId: penalty.guardId?._id || penalty.guardId,
        companyId: penalty.companyId?._id || penalty.companyId || resolvedCompanyId,
        startOfDay,
        endOfDay,
        exclude: {
          penaltyId: penalty._id,
          selfieReminderId: (penalty as any).selfieReminderId ?? null,
        },
      });
    }

    const formattedPenalty = {
      ...penalty,
      guardName: penalty.guardId?.name || null,
      siteName: penalty.siteManagementId?.name || null,
      companyName: penalty.companyId?.companyName || penalty.companyId?.name || null,
      actionByName: penalty.actionBy?.name || null,
      createdByName: penalty.createdBy?.name || penalty.siteManagementId?.name || null,
      isDayFinalAttendanceAction,
      ...previousPreview,
    };

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "penalty.details_retrieved",
      formattedPenalty
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// PATCH /penalties/:id/review
export const reviewPenalty = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as any;
    const { status, companyPenaltyAmount, rejectReason } = req.body;
    const loggedInUser = req.user;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return await prepareErrorResponse(req, res, "penalty.not_found", StatusCodes.BAD_REQUEST);
    }

    const penalty = await Penalty.findById(id);
    if (!penalty) {
      return await prepareErrorResponse(req, res, "penalty.not_found", StatusCodes.NOT_FOUND);
    }

    if (penalty.status !== PenaltyStatus.PENDING) {
      return await prepareErrorResponse(req, res, "penalty.already_reviewed", StatusCodes.BAD_REQUEST);
    }

    const resolvedCompanyId = await getCompanyId(req);
    if (String(penalty.companyId) !== String(resolvedCompanyId)) {
      return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    if (status === PenaltyStatus.APPROVED) {
      const finalAmount = companyPenaltyAmount !== undefined && companyPenaltyAmount !== null
        ? companyPenaltyAmount
        : penalty.sitePenaltyAmount;

      const penaltyDate = new Date(penalty.date || penalty.createdAt);
      const companyTimezone = await getCompanyAttendanceTimezone(String(penalty.companyId));

      await assertPenaltyAmountWithinSalaryLimit(
        String(penalty.guardId),
        String(penalty.companyId),
        penaltyDate,
        Number(finalAmount)
      );

      const { month, year } = resolvePenaltySalaryMonthYear(penaltyDate, companyTimezone);

      let salary = await Salary.findOne({
        assigneeId: penalty.guardId,
        company: penalty.companyId,
        month,
        year,
        isDeleted: 0,
      });

      if (salary && salary.isSalaryGiven) {
        return await prepareErrorResponse(req, res, "penalty.cannot_review_released_salary", StatusCodes.BAD_REQUEST);
      }

      if (!salary) {
        salary = await Salary.create({
          assigneeId: penalty.guardId,
          company: penalty.companyId,
          month,
          year,
          penaltyDeductions: finalAmount,
          isPenaltyUpdate: true,
          isSalaryGiven: false,
        });
      } else {
        salary.penaltyDeductions = Number(((salary.penaltyDeductions ?? 0) + finalAmount).toFixed(2));
        salary.isPenaltyUpdate = true;
        await salary.save();
      }

      penalty.status = PenaltyStatus.APPROVED;
      penalty.companyPenaltyAmount = finalAmount;
    } else {
      penalty.status = PenaltyStatus.REJECTED;
      penalty.rejectReason = rejectReason;
    }

    penalty.actionBy = loggedInUser._id;
    penalty.actionAt = new Date();

    await penalty.save();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "penalty.reviewed",
      penalty
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// PATCH /penalties/:id/revoke — company / company role only
export const revokePenalty = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as any;
    const { revokeReason, attendanceAction } = req.body as {
      revokeReason?: string | null;
      attendanceAction?: "approve" | "keep_previous" | null;
    };
    const loggedInUser = req.user;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return await prepareErrorResponse(req, res, "penalty.not_found", StatusCodes.BAD_REQUEST);
    }

    const penalty = await Penalty.findById(id);
    if (!penalty) {
      return await prepareErrorResponse(req, res, "penalty.not_found", StatusCodes.NOT_FOUND);
    }

    if (penalty.status !== PenaltyStatus.APPROVED) {
      return await prepareErrorResponse(req, res, "penalty.only_approved_can_revoke", StatusCodes.BAD_REQUEST);
    }

    const resolvedCompanyId = await getCompanyId(req);
    if (String(penalty.companyId) !== String(resolvedCompanyId)) {
      return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    const finalAmount = Number(
      penalty.companyPenaltyAmount != null ? penalty.companyPenaltyAmount : penalty.sitePenaltyAmount
    );
    const penaltyDate = new Date(penalty.date || penalty.createdAt);
    const companyTimezone = await getCompanyAttendanceTimezone(String(penalty.companyId));
    const { month, year } = resolvePenaltySalaryMonthYear(penaltyDate, companyTimezone);

    const salary = await Salary.findOne({
      assigneeId: penalty.guardId,
      company: penalty.companyId,
      month,
      year,
      isDeleted: 0,
    });

    if (salary?.isSalaryGiven) {
      return await prepareErrorResponse(
        req,
        res,
        "penalty.cannot_revoke_released_salary",
        StatusCodes.BAD_REQUEST
      );
    }

    const isDayFinalAttendanceAction = await isPenaltyDayFinalAttendanceAction(penalty._id);
    if (isDayFinalAttendanceAction && !attendanceAction) {
      return await prepareErrorResponse(
        req,
        res,
        "penalty.attendance_action_required",
        StatusCodes.BAD_REQUEST
      );
    }

    if (salary && finalAmount > 0) {
      salary.penaltyDeductions = Number(
        Math.max(0, (salary.penaltyDeductions ?? 0) - finalAmount).toFixed(2)
      );
      salary.isPenaltyUpdate = true;
      salary.finalSalary = computeMonthlyNetPay({
        presentDaysWage: salary.presentDaysWage,
        overtimeAmount: salary.overtimeAmount,
        bonus: salary.bonus,
        leaveDeductions: salary.leaveDeductions,
        absentDeductions: salary.absentDeductions,
        penaltyDeductions: salary.penaltyDeductions,
        // taxAmount: salary.taxAmount,
      });
      salary.taxAmount = 0;
      await salary.save();
    }

    penalty.status = PenaltyStatus.REVOKED;
    penalty.revokeReason = revokeReason?.trim() || null;
    penalty.actionBy = loggedInUser._id;
    penalty.actionAt = new Date();
    await penalty.save();

    // Always clear the User Attendance day-final badge after salary revoke.
    // "approve" restores hours via clear helper; "keep_previous" restores prior
    // Approval / Manual / Selfie day-final when one exists.
    if (isDayFinalAttendanceAction) {
      await approveAttendanceAfterPenaltyRevoke({
        penaltyId: penalty._id,
        performedBy: loggedInUser._id,
      });

      if (attendanceAction === "keep_previous") {
        const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
          penalty.companyId,
          penalty.date || penalty.createdAt || new Date()
        );
        await restorePreviousDayFinalAfterRevoke({
          guardId: penalty.guardId,
          companyId: penalty.companyId,
          startOfDay,
          endOfDay,
          exclude: {
            penaltyId: penalty._id,
            selfieReminderId: (penalty as any).selfieReminderId ?? null,
          },
          actorId: loggedInUser._id,
          actorUserType: loggedInUser.userType,
        });
      }
    }

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "penalty.revoked", {
      ...penalty.toObject(),
      isDayFinalAttendanceAction: false,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// GET /penalties/salary-limit/:guardId
export const getPenaltySalaryLimitByGuard = async (req: Request, res: Response) => {
  try {
    const { guardId } = req.params as { guardId: string };
    const dateQuery = (req.query.date as string | undefined)?.trim();

    if (!mongoose.Types.ObjectId.isValid(guardId)) {
      return await prepareErrorResponse(req, res, "penalty.guard_id_invalid", StatusCodes.BAD_REQUEST);
    }

    const resolvedCompanyId = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(String(resolvedCompanyId));
    const refDate = dateQuery
      ? normalizeJoinDateToStoredInstant(dateQuery, companyTimezone)
      : normalizeJoinDateToStoredInstant(
          moment.tz(companyTimezone).format("YYYY-MM-DD"),
          companyTimezone
        );

    const limit = await getPenaltySalaryLimit(guardId, String(resolvedCompanyId), refDate);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "penalty.salary_limit_retrieved",
      limit
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};
