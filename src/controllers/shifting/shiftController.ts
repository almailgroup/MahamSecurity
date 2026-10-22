import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Shifting } from "../../models/shiftingModel";
import {
  findShiftByCompany,
  getCompanyId,
  checkShiftActiveSchedules,
  findActiveUserByCompany,
  getCompanyAttendanceTimezone,
} from "../../utils/helper/userHelper";
import { throwError } from "../../utils/handler/errorHandler";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { Types } from "mongoose";
import { UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import { Scheduling } from "../../models/schedulingModel";
import { recalculateGrossMinutesIfShiftNotStarted } from "../../utils/helper/dailyAttendanceHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";

// Create Shifting
async function createShifting(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const siteManagementId = (req.body.siteManagementId || req.body.siteId) as string;
    const { shiftName: rawShiftName, startTime, endTime, description } = req.body;
    const createdBy = req.user._id;

    // Trim the shiftName
    const shiftName = rawShiftName?.trim();

    // DB Existence Checks for site
    const site = await findActiveUserByCompany(
      siteManagementId,
      companyId,
      UserType.SITE_MANAGEMENT
    );
    if (!site) return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);

    // Conflict check: same site, overlapping shift time
    const conflict = await hasShiftConflict({
      siteManagementId,
      startTime,
      endTime,
    });
    if (conflict) throwError("shifting.Shift_conflict", StatusCodes.CONFLICT);

    await Shifting.create({
      companyId,
      siteManagementId,
      shiftName,
      startTime,
      endTime,
      description,
      createdBy,
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "shifting.Shift_created");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get all shif
async function getAllShifts(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const { userType, _id: loginUserId } = req.user as UserPayload;
    // Pagination
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;

    // Filters
    const siteId = (req.query.siteManagementId || req.query.siteId) as string;
    const search = (req.query.search as string)?.trim();
    const isActive = req.query.isActive as string;

    // Build match conditions
    const matchStage: any = {
      companyId: new Types.ObjectId(companyId),
      isDeleted: 0,
    };

    if (userType === UserType.SITE_MANAGEMENT) {
      matchStage.siteManagementId = new Types.ObjectId(String(loginUserId));
    } else if (userType === UserType.SITE_SUPERVISOR) {
      matchStage.siteManagementId = {
        $in: await getSiteSupervisorAssignedSiteIds(loginUserId, companyId),
      };
    } else if (siteId && Types.ObjectId.isValid(siteId)) {
      matchStage.siteManagementId = new Types.ObjectId(siteId);
    }

    // if (search) {
    //   const searchRegex = { $regex: search, $options: "i" };
    //   matchStage.shiftName = searchRegex;
    // }

    if (isActive === "1" || isActive === "2") {
      matchStage.isActive = +isActive;
    }

    const pipeline: any[] = [
      { $match: matchStage },
      // {
      //   $lookup: {
      //     from: "users",
      //     localField: "companyId",
      //     foreignField: "_id",
      //     as: "company",
      //   },
      // },
      // { $unwind: { path: "$company", preserveNullAndEmptyArrays: true } },
      // {
      //   $lookup: {
      //     from: "companies",
      //     localField: "company._id",
      //     foreignField: "company",
      //     as: "companyDetails",
      //   },
      // },
      // {
      //   $unwind: { path: "$companyDetails", preserveNullAndEmptyArrays: true },
      // },
      // {
      //   $addFields: {
      //     company: {
      //       $mergeObjects: ["$company", "$companyDetails"],
      //     },
      //   },
      // },
      {
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },
    ];
    // Apply search filter *after* site lookup
    if (search) {
      const searchRegex = { $regex: search, $options: "i" };
      pipeline.push({
        $match: {
          $or: [{ shiftName: searchRegex }, { "site.name": searchRegex }],
        },
      });
    }
    pipeline.push({
      $facet: {
        data: [
          { $sort: { startTime: 1 } },
          ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          {
            $project: {
              _id: 1,
              shiftName: 1,
              startTime: 1,
              endTime: 1,
              description: 1,
              isActive: 1,
              createdAt: 1,
              siteManagementId: 1,

              // site info (legacy `site` alias for portal)
              "site._id": 1,
              "site.name": 1,
              "site.isDeleted": 1,
              "site.isActive": 1,
            },
          },
        ],
        totalCount: [{ $count: "count" }],
      },
    });

    const result = await Shifting.aggregate(pipeline);

    const shifts = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;
    return preparePaginationResponse(StatusCodes.OK, req, res, shifts, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Update Shifting
async function updateShifting(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const { shiftingId, shiftName, startTime, endTime, description } = req.body;

    // Find existing shift
    const existingShift = await findShiftByCompany(shiftingId, companyId);
    if (!existingShift) return throwError("shifting.Shift_not_found", StatusCodes.NOT_FOUND);

    // Determine what start and end times will be after update
    const newStartTime = startTime ?? existingShift.startTime;
    const newEndTime = endTime ?? existingShift.endTime;
    const newSiteManagementId: any = existingShift.siteManagementId;

    // validateStartEndTime(newStartTime, newEndTime);

    // If site, startTime and endTime are all present after update, check conflicts
    if (newSiteManagementId && newStartTime && newEndTime) {
      const conflict = await hasShiftConflict({
        siteManagementId: newSiteManagementId,
        startTime: newStartTime,
        endTime: newEndTime,
        excludeId: shiftingId,
      });
      if (conflict) return throwError("shifting.Shift_conflict", StatusCodes.CONFLICT);
    }

    // Update only provided fields
    if (startTime) existingShift.startTime = startTime;
    if (endTime) existingShift.endTime = endTime;
    if (description !== undefined) existingShift.description = description;

    const standardNames = ["Morning", "Afternoon", "Evening"];
    const wasCustom = !standardNames.includes(String(existingShift.shiftName || "").trim());
    if (wasCustom) {
      // Keep Custom name in sync with times (never rename to Morning/Afternoon/Evening here)
      existingShift.shiftName = `Custom ${existingShift.startTime}-${existingShift.endTime}`;
    } else if (shiftName) {
      existingShift.shiftName = shiftName.trim();
    }

    await existingShift.save();

    const companyTimezone = await getCompanyAttendanceTimezone(companyId);
    // Refresh gross hours for schedules where today's shift has not started
    await recalculateGrossMinutesIfShiftNotStarted({
      companyId,
      timezone: companyTimezone,
      shiftId: shiftingId,
    });

    // Always inform that updated shift timing applies only to not-started / future schedules
    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "shifting.Shifting_updated_future_only"
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Active and Deactive Shift
async function updateShiftingStatus(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const shiftingId = req.query.shiftingId as string;

    if (!shiftingId || !Types.ObjectId.isValid(shiftingId))
      return throwError("shifting.Invalid_shift_id", StatusCodes.BAD_REQUEST);

    // Find existing shift, must not be deleted
    const existingShift = await Shifting.findOne({
      _id: shiftingId,
      companyId,
      isDeleted: 0,
    });
    if (!existingShift) return throwError("shifting.Shift_not_found", StatusCodes.NOT_FOUND);

    // Toggle isActive
    const newStatus = existingShift.isActive === 1 ? 2 : 1;

    // If activating, check conflicts on the same site
    if (newStatus === 1) {
      const conflict = await hasShiftConflict({
        siteManagementId: existingShift.siteManagementId.toString(),
        startTime: existingShift.startTime,
        endTime: existingShift.endTime,
        excludeId: shiftingId,
      });

      if (conflict) return throwError("shifting.Shift_conflict", StatusCodes.CONFLICT);
    }
    // Check if shift has active schedules when deactivating
    else {
      const existingSchedule = await checkShiftActiveSchedules(shiftingId);
      if (existingSchedule) {
        return throwError(
          "shifting.Cannot_deactivate_shift_with_active_schedules",
          StatusCodes.BAD_REQUEST
        );
      }
    }

    // Update status
    existingShift.isActive = newStatus;
    await existingShift.save();

    const message =
      newStatus === 1
        ? "shifting.Shift_activated_successfully"
        : "shifting.Shift_deactivated_successfully";

    return prepareSuccessResponse(StatusCodes.OK, req, res, message);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error.message || "error.internal_server_error",
      error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete shift
async function deleteShifting(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const shiftingId = req.query.shiftingId as string;
    if (!shiftingId || !Types.ObjectId.isValid(shiftingId))
      return throwError("shifting.Invalid_shift_id", StatusCodes.BAD_REQUEST);

    // Find shift not already deleted
    const existingShift = await Shifting.findOne({
      _id: shiftingId,
      companyId,
    });
    if (!existingShift) return throwError("shifting.Shift_not_found", StatusCodes.NOT_FOUND);

    if (existingShift.isDeleted === 1)
      return throwError("shifting.Shift_already_deleted", StatusCodes.BAD_REQUEST);

    // Check if shift has active schedules
    const existingSchedule = await checkShiftActiveSchedules(shiftingId);
    if (existingSchedule) {
      return throwError(
        "shifting.Cannot_delete_shift_with_active_schedules",
        StatusCodes.BAD_REQUEST
      );
    }

    existingShift.isDeleted = 1;
    existingShift.isActive = 2;
    await existingShift.save();

    return prepareSuccessResponse(StatusCodes.OK, req, res, "shifting.Shift_deleted_successfully");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error.message || "error.internal_server_error",
      error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Utility to convert "HH:mm" => minutes
const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

// Reusable conflict check function
async function hasShiftConflict({
  siteManagementId,
  startTime,
  endTime,
  excludeId,
}: {
  siteManagementId: string;
  startTime: string;
  endTime: string;
  excludeId?: string;
}) {
  const query: any = {
    siteManagementId,
    // isActive: 1,
    isDeleted: 0,
    startTime,
    endTime,
  };

  if (excludeId) {
    query._id = { $ne: excludeId };
  }
  return await Shifting.findOne(query);
}

// Validate start < end time
function validateStartEndTime(startTime: string, endTime: string) {
  if (toMinutes(startTime) >= toMinutes(endTime)) {
    throw new Error("validation.start_must_be_less_than_end");
  }
}

// Check for existing scheduling
async function checkExistingScheduling(shiftingId: string) {
  const today = new Date();

  // Check for existing schedules
  const existingSchedules = await Scheduling.findOne({
    shiftId: shiftingId,
    isDeleted: 0,
    isCancel: 1,
    $or: [
      // Schedule starts today or in future
      {
        $expr: {
          $gte: [
            { $dateToString: { format: "%Y-%m-%d", date: "$fromDate" } },
            { $dateToString: { format: "%Y-%m-%d", date: today } },
          ],
        },
      },
      // Schedule ends today or in future
      {
        $expr: {
          $gte: [
            { $dateToString: { format: "%Y-%m-%d", date: "$toDate" } },
            { $dateToString: { format: "%Y-%m-%d", date: today } },
          ],
        },
      },
    ],
  });
  return existingSchedules;
}

// async function hasShiftConflict({
//   siteId,
//   startTime,
//   endTime,
//   excludeId,
// }: {
//   siteId: string;
//   startTime: string;
//   endTime: string;
//   excludeId?: string;
// }) {
//   return await Shifting.findOne({
//     _id: { $ne: excludeId },
//     siteId,
//     isActive: 1,
//     isDeleted: 0,
//     $or: [
//       {
//         $and: [
//           { startTime: { $lte: startTime } },
//           { endTime: { $gt: startTime } },
//         ],
//       },
//       {
//         $and: [{ startTime: { $lt: endTime } }, { endTime: { $gte: endTime } }],
//       },
//       {
//         $and: [
//           { startTime: { $gte: startTime } },
//           { endTime: { $lte: endTime } },
//         ],
//       },
//     ],
//   });
// }

export default {
  createShifting,
  getAllShifts,
  updateShifting,
  updateShiftingStatus,
  deleteShifting,
};
