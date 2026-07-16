import { Request, Response } from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import { Penalty } from "../../models/penaltyModel";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { Salary } from "../../models/salaryModel";
import { UserType, SalaryStatus, PenaltyStatus, NotificationType } from "../../utils/enum";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { sendNotification } from "../notification/notificationController";
import { sendNotificationToCompanyAndSupervisors } from "../../utils/helper/notificationHelper";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  normalizeCompanyLocalDayEndToStoredInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";

const resolvePenaltySalaryMonthYear = (penaltyDate: Date, timezone: string) => {
  const zone = resolveAttendanceZone(timezone);
  const local = moment.tz(penaltyDate, zone);
  return {
    month: local.month() + 1,
    year: local.year(),
  };
};

// POST /penalties
export const createPenalty = async (req: Request, res: Response) => {
  try {
    const { guardId, comments, penaltyAmount, inspectionId, date } = req.body;
    const sitePenaltyAmount = penaltyAmount;
    const loggedInUser = req.user;

    const guardUser = await User.findOne({ _id: guardId, userType: UserType.GUARD, isDeleted: 0 });
    if (!guardUser) {
      return await prepareErrorResponse(req, res, "user.user_not_found", StatusCodes.NOT_FOUND);
    }

    const guardProfile = await Guard.findOne({ user: guardId });
    if (!guardProfile) {
      return await prepareErrorResponse(req, res, "guard.guard_not_found", StatusCodes.NOT_FOUND);
    }

    const resolvedCompanyId = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(String(resolvedCompanyId));
    let siteId: any = null;

    if (loggedInUser.userType === UserType.SITES) {
      siteId = loggedInUser._id;
      if (String(guardProfile.siteId) !== String(loggedInUser._id)) {
        return await prepareErrorResponse(req, res, "auth.guard_not_assigned_to_site", StatusCodes.FORBIDDEN);
      }
    } else {
      siteId = guardProfile.siteId;
    }

    if (!siteId) {
      return await prepareErrorResponse(req, res, "guard.guard_not_assigned_to_any_site", StatusCodes.BAD_REQUEST);
    }

    const penaltyDate = date
      ? normalizeJoinDateToStoredInstant(date, companyTimezone)
      : normalizeJoinDateToStoredInstant(
          moment.tz(companyTimezone).format("YYYY-MM-DD"),
          companyTimezone
        );
    const isAutoApproved = [UserType.COMPANY, UserType.SUPERVISOR].includes(loggedInUser.userType);
    const status = isAutoApproved ? PenaltyStatus.APPROVED : PenaltyStatus.PENDING;
    const companyPenaltyAmount = isAutoApproved ? sitePenaltyAmount : null;
    const actionBy = isAutoApproved ? loggedInUser._id : null;
    const actionAt = isAutoApproved ? new Date() : null;

    if (isAutoApproved) {
      const { month, year } = resolvePenaltySalaryMonthYear(penaltyDate, companyTimezone);

      let salary = await Salary.findOne({
        guard: guardId,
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
          guard: guardId,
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

    const penalty = new Penalty({
      guardId,
      companyId: resolvedCompanyId,
      siteId,
      inspectionId: inspectionId || undefined,
      comments,
      sitePenaltyAmount,
      companyPenaltyAmount,
      status,
      actionBy,
      actionAt,
      createdBy: loggedInUser._id,
      date: penaltyDate,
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
            siteId: penalty.siteId,
            penaltyId: penalty._id,
            guardName: guardUser.name,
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

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();
    const status = req.query.status as string;
    const guardId = req.query.guardId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    const query: any = {};

    // Apply role-based scoping
    if (loggedInUser.userType === UserType.GUARD) {
      query.guardId = loggedInUser._id;
    } else if (loggedInUser.userType === UserType.SITES) {
      query.siteId = loggedInUser._id;
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(loggedInUser.userType)) {
      query.companyId = resolvedCompanyId;
    }

    // Apply filters
    if (status) {
      if (!isNaN(Number(status))) {
        query.status = Number(status);
      } else {
        if (status === "PENDING") query.status = PenaltyStatus.PENDING;
        else if (status === "APPROVED") query.status = PenaltyStatus.APPROVED;
        else if (status === "REJECTED") query.status = PenaltyStatus.REJECTED;
      }
    }

    if (guardId && mongoose.Types.ObjectId.isValid(guardId)) {
      query.guardId = new mongoose.Types.ObjectId(guardId);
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
      query.$and.push({
        $or: [
          { date: dateQuery },
          { date: { $exists: false }, createdAt: dateQuery },
        ],
      });
    }

    // Optional text search on guard name, site name, and comments
    if (search) {
      const companyObjectId = new mongoose.Types.ObjectId(String(resolvedCompanyId));

      const matchingGuards = await User.find({
        userType: UserType.GUARD,
        isDeleted: 0,
        companyId: companyObjectId,
        name: { $regex: search, $options: "i" },
      }).select("_id").lean();

      const matchingSites = await User.find({
        userType: UserType.SITES,
        isDeleted: 0,
        companyId: companyObjectId,
        name: { $regex: search, $options: "i" },
      }).select("_id").lean();

      const guardIds = matchingGuards.map((g) => g._id);
      const siteIds = matchingSites.map((s) => s._id);

      if (!query.$and) query.$and = [];
      query.$and.push({
        $or: [
          { guardId: { $in: guardIds } },
          { siteId: { $in: siteIds } },
          { comments: { $regex: search, $options: "i" } },
        ],
      });
    }

    const [penalties, total] = await Promise.all([
      Penalty.find(query)
        .populate({ path: "guardId", select: "name email mobile profileImage" })
        .populate({ path: "siteId", select: "name email" })
        .populate({ path: "companyId", select: "name companyName" })
        .populate({ path: "actionBy", select: "name" })
        .populate({ path: "createdBy", select: "name" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Penalty.countDocuments(query),
    ]);

    const formattedPenalties = penalties.map((item: any) => ({
      ...item,
      guardName: item.guardId?.name || null,
      siteName: item.siteId?.name || null,
      companyName: item.companyId?.companyName || item.companyId?.name || null,
      actionByName: item.actionBy?.name || null,
      createdByName: item.createdBy?.name || item.siteId?.name || null,
    }));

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

// GET /penalties/:id
export const getPenaltyById = async (req: Request, res: Response) => {
  try {
    const { id } = req.params as any;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return await prepareErrorResponse(req, res, "penalty.not_found", StatusCodes.BAD_REQUEST);
    }

    const penalty = (await Penalty.findById(id)
      .populate({ path: "guardId", select: "name email mobile profileImage" })
      .populate({ path: "siteId", select: "name email" })
      .populate({ path: "companyId", select: "name companyName" })
      .populate({ path: "actionBy", select: "name" })
      .populate({ path: "createdBy", select: "name" })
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
    if (loggedInUser.userType === UserType.SITES) {
      const isGuardAtSite = await Guard.findOne({ user: penalty.guardId?._id, siteId: loggedInUser._id }).lean();
      if (!isGuardAtSite && String(penalty.siteId?._id) !== String(loggedInUser._id)) {
        return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
      }
    }
    if ([UserType.COMPANY, UserType.SUPERVISOR].includes(loggedInUser.userType) && String(penalty.companyId?._id) !== String(resolvedCompanyId)) {
      return await prepareErrorResponse(req, res, "auth.unauthorized_access", StatusCodes.FORBIDDEN);
    }

    const formattedPenalty = {
      ...penalty,
      guardName: penalty.guardId?.name || null,
      siteName: penalty.siteId?.name || null,
      companyName: penalty.companyId?.companyName || penalty.companyId?.name || null,
      actionByName: penalty.actionBy?.name || null,
      createdByName: penalty.createdBy?.name || penalty.siteId?.name || null,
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
      const { month, year } = resolvePenaltySalaryMonthYear(penaltyDate, companyTimezone);

      let salary = await Salary.findOne({
        guard: penalty.guardId,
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
          guard: penalty.guardId,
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

    // Send notification to Site Supervisor / Site
    try {
      const guardUser = await User.findById(penalty.guardId).select("name").lean();
      await sendNotification({
        senderId: loggedInUser._id,
        recipientId: penalty.siteId,
        notificationType: penalty.status === PenaltyStatus.APPROVED ? NotificationType.PENALTY_APPROVED : NotificationType.PENALTY_REJECTED,
        guardId: penalty.guardId,
        siteId: penalty.siteId,
        penaltyId: penalty._id,
        guardName: guardUser?.name || "guard",
        companyPenaltyAmount: penalty.companyPenaltyAmount,
        rejectionReason: penalty.rejectReason,
      });
    } catch (notifError) {
      console.error("Failed to send penalty review notification:", notifError);
    }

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
