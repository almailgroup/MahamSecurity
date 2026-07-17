import { Request, Response } from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import { User } from "../../models/userModel";
import {
  SelfieReminderActionStatus,
  SelfieReminderStatus,
  UserType,
} from "../../utils/enum";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { createManualSelfieReminder } from "../../utils/helper/selfieReminderHelper";
import { calculateDistanceInKm } from "../../utils/helper/distanceHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import { verifyAttendanceProfileFace } from "../../utils/helper/attendanceProfileFaceHelper";

export const sendManualSelfieReminder = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const guardId = String(req.body.guardId || req.params.guardId || "");

    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
      return prepareErrorResponse(
        req,
        res,
        "validation.invalid_id",
        StatusCodes.BAD_REQUEST
      );
    }

    const guardUser = await User.findOne({
      _id: guardId,
      userType: UserType.GUARD,
      isDeleted: 0,
      companyId,
    }).select("_id");

    if (!guardUser) {
      return prepareErrorResponse(req, res, "guard.guard_not_found", StatusCodes.NOT_FOUND);
    }

    const result = await createManualSelfieReminder({
      guardId,
      companyId: String(companyId),
      senderCompanyId: String(req.user._id),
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
    const { selfieReminderId, selfieImage, coordinates } = req.body;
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

    if (row.status !== SelfieReminderStatus.SENT) {
      if (row.status === SelfieReminderStatus.MISSED) {
        return prepareErrorResponse(
          req,
          res,
          "selfie_reminder.upload_window_expired",
          StatusCodes.BAD_REQUEST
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
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.not_ready_for_upload",
        StatusCodes.BAD_REQUEST
      );
    }

    if (row.deadlineAt && new Date() > new Date(row.deadlineAt)) {
      row.status = SelfieReminderStatus.MISSED;
      row.actionStatus = SelfieReminderActionStatus.PENDING;
      await row.save();
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.upload_window_expired",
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

    const companyTz = await getCompanyAttendanceTimezone(String(row.companyId));
    const profileVerification = await verifyAttendanceProfileFace(
      userId,
      String(selfieImage).trim(),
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

    const zone = resolveAttendanceZone(companyTz);
    const uploadedAt = moment.tz(zone).utc().toDate();

    row.selfieImageUrl = profileVerification.selfie.imageUrl;
    row.selfieLatitude = profileVerification.selfie.latitude;
    row.selfieLongitude = profileVerification.selfie.longitude;
    row.selfieUploadedAt = uploadedAt;
    row.withinGeofence = true;
    row.status = SelfieReminderStatus.RESPONDED;
    await row.save();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "selfie_reminder.uploaded_successfully",
      {
        selfieReminderId: row._id,
        dailyAttendanceId: row.dailyAttendanceId,
        selfieImageUrl: row.selfieImageUrl,
        selfieUploadedAt: row.selfieUploadedAt,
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

export const listMissedSelfieReminders = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const page = parseInt(String(req.query.page || "1"), 10) || 1;
    const limit = parseInt(String(req.query.limit || "10"), 10) || 10;
    const skip = (page - 1) * limit;
    const siteIdFilter = req.query.siteId ? String(req.query.siteId) : null;
    const guardIdFilter = req.query.guardId ? String(req.query.guardId) : null;
    const search = String(req.query.search || "").trim();

    const match: Record<string, any> = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
      status: SelfieReminderStatus.MISSED,
      actionStatus: SelfieReminderActionStatus.PENDING,
    };

    if (req.user.userType === UserType.SITES) {
      match.siteId = new mongoose.Types.ObjectId(String(req.user._id));
    } else if (siteIdFilter && mongoose.Types.ObjectId.isValid(siteIdFilter)) {
      match.siteId = new mongoose.Types.ObjectId(siteIdFilter);
    }

    if (guardIdFilter && mongoose.Types.ObjectId.isValid(guardIdFilter)) {
      match.guardId = new mongoose.Types.ObjectId(guardIdFilter);
    }

    const pipeline: any[] = [
      { $match: match },
      { $sort: { deadlineAt: -1, createdAt: -1 } },
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "guard",
          pipeline: [{ $project: { name: 1, email: 1, mobile: 1 } }],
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
          from: "shiftings",
          localField: "shiftId",
          foreignField: "_id",
          as: "shift",
          pipeline: [{ $project: { shiftName: 1, startTime: 1, endTime: 1 } }],
        },
      },
      {
        $project: {
          dailyAttendanceId: 1,
          attendanceId: 1,
          scheduledAt: 1,
          sentAt: 1,
          deadlineAt: 1,
          status: 1,
          actionStatus: 1,
          source: 1,
          selfieImageUrl: 1,
          guard: { $arrayElemAt: ["$guard", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          shift: { $arrayElemAt: ["$shift", 0] },
          createdAt: 1,
        },
      },
    ];

    if (search) {
      pipeline.push({
        $match: {
          "guard.name": { $regex: search, $options: "i" },
        },
      });
    }

    pipeline.push({
      $facet: {
        data: [{ $skip: skip }, { $limit: limit }],
        total: [{ $count: "count" }],
      },
    });

    const result = await SelfieReminderRequest.aggregate(pipeline);
    const data = result[0]?.data || [];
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
