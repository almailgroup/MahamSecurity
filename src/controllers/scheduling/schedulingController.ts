import { Request, Response } from "express";
import { Scheduling } from "../../models/schedulingModel";
import { StatusCodes } from "http-status-codes";
import mongoose, { Types } from "mongoose";
import { getCompanyId } from "../../utils/helper/userHelper";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { CheckConflictOptions } from "../../utils/interface/scheduling";
import { Shifting } from "../../models/shiftingModel";
import moment from "moment";
import { throwError } from "../../utils/handler/errorHandler";

// ✅ Create Scheduling
async function createScheduling(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const { shiftId, guardId, siteId, fromDate, toDate } = req.body;
    const assignedBy = req.user._id;

    const hasConflict = await checkGuardShiftConflict({
      guardId,
      shiftId,
      fromDate,
      toDate
    });
    if (hasConflict)
      return throwError(
        "scheduling.Conflict_guard_shift",
        StatusCodes.NOT_FOUND
      );

    await Scheduling.create({
      companyId,
      shiftId,
      guardId,
      siteId,
      assignedBy,
      fromDate,
      toDate,
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "scheduling.Scheduling_created"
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

// ✅ Get All Scheduling
async function getAllScheduling(req: Request, res: Response) {
  try {
    const companyId: any = await getCompanyId(req);
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const guardId = req.query.guardId as string;
    const siteId = req.query.siteId as string;
    const shiftId = req.query.shiftId as string;
    const isCancel = req.query.isCancel as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    const match: any = { companyId: new Types.ObjectId(companyId) };

    if (guardId && Types.ObjectId.isValid(guardId))
      match.guardId = new Types.ObjectId(guardId);
    if (siteId && Types.ObjectId.isValid(siteId))
      match.siteId = new Types.ObjectId(siteId);
    if (shiftId && Types.ObjectId.isValid(shiftId))
      match.shiftId = new Types.ObjectId(shiftId);
    if (isCancel !== undefined && !isNaN(parseInt(isCancel)))
      match.isCancel = parseInt(isCancel);
    if (fromDate || toDate) {
      match.fromDate = {};
      if (fromDate) match.fromDate.$gte = new Date(fromDate);
      if (toDate) match.fromDate.$lte = new Date(toDate);
    }

    const pipeline: any[] = [
      { $match: match },

      // 🔹 Populate guard
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                isActive: 1,
                location: 1,
                address: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },

      // 🔹 Populate company
      {
        $lookup: {
          from: "users",
          localField: "companyId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                isActive: 1,
                location: 1,
                address: 1,
              },
            },
          ],
          as: "company",
        },
      },
      { $unwind: { path: "$company", preserveNullAndEmptyArrays: true } },

      // 🔹 Populate site
      {
        $lookup: {
          from: "users",
          localField: "siteId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                isActive: 1,
                location: 1,
                address: 1,
              },
            },
          ],
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },

      // 🔹 Populate shift
      {
        $lookup: {
          from: "shiftings",
          localField: "shiftId",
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

      // 🔸 Pagination and count
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const result = await Scheduling.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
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
}

// ✅ Update Scheduling
async function updateScheduling(req: Request, res: Response) {
  try {
    const { schedulingId, shiftId, guardId, siteId, fromDate, toDate } =
      req.body;

    const scheduling = await Scheduling.findById(schedulingId);
    if (!scheduling)
      return throwError(
        "scheduling.Scheduling_Not_found",
        StatusCodes.NOT_FOUND
      );

    // Final values for validation and conflict check
    const finalFromDate = fromDate || scheduling.fromDate;
    const finalToDate = toDate || scheduling.toDate;

    // Validate fromDate < toDate
    if (new Date(finalFromDate) >= new Date(finalToDate)) {
      return throwError(
        "scheduling.FromDate_must_be_less_than_ToDate",
        StatusCodes.BAD_REQUEST
      );
    }

    // Use either new or existing values for conflict check
    const finalGuardId = guardId || scheduling.guardId;
    const finalShiftId = shiftId || scheduling.shiftId;

    const hasConflict = await checkGuardShiftConflict({
      guardId: finalGuardId,
      shiftId: finalShiftId,
      fromDate: finalFromDate,
      toDate: finalToDate,
      schedulingId, // exclude current scheduling
    });

    if (hasConflict) {
      return throwError(
        "scheduling.Conflict_guard_shift",
        StatusCodes.CONFLICT
      );
    }

    // Proceed with update if no conflict
    if (shiftId) scheduling.shiftId = shiftId;
    if (guardId) scheduling.guardId = guardId;
    if (siteId) scheduling.siteId = siteId;
    if (fromDate) scheduling.fromDate = fromDate;
    if (toDate) scheduling.toDate = toDate;

    await scheduling.save();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "scheduling.Scheduling_updated"
    );
  } catch (error: any) {
    return prepareErrorResponse(req, res, error.message, error.statusCode);
  }
}

// ✅ Cancel Scheduling
async function cancelScheduling(req: Request, res: Response) {
  try {
    const schedulingId = req.query.schedulingId as string;

    const scheduling = await Scheduling.findById(schedulingId);
    if (!scheduling)
      return throwError("scheduling.Not_found", StatusCodes.NOT_FOUND);

    // scheduling.isCancel = true;
    await scheduling.save();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "scheduling.Cancelled"
    );
  } catch (error: any) {
    return prepareErrorResponse(req, res, error.message, error.statusCode);
  }
}

// ✅ Delete Scheduling
async function deleteScheduling(req: Request, res: Response) {
  try {
    const schedulingId = req.query.schedulingId as string;

    const scheduling = await Scheduling.findById(schedulingId);
    if (!scheduling)
      return throwError("scheduling.Not_found", StatusCodes.NOT_FOUND);

    await scheduling.deleteOne();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "scheduling.Deleted"
    );
  } catch (error: any) {
    return prepareErrorResponse(req, res, error.message, error.statusCode);
  }
}

async function checkGuardShiftConflict({
  guardId,
  shiftId,
  fromDate,
  toDate,
  schedulingId,
}: CheckConflictOptions): Promise<boolean> {
  const shift = await Shifting.findById(shiftId);
  if (!shift) return false;

  // First check for exact duplicate shifts
  const duplicateQuery: any = {
    guardId: new mongoose.Types.ObjectId(guardId),
    shiftId: new mongoose.Types.ObjectId(shiftId),
    fromDate: new Date(fromDate),
    toDate: new Date(toDate),
    isCancel: 1
  };

  if (schedulingId) {
    duplicateQuery._id = { $ne: new mongoose.Types.ObjectId(schedulingId) };
  }

  const duplicateExists = await Scheduling.findOne(duplicateQuery);
  if (duplicateExists) {
    return true; // Found exact duplicate
  }

  // Convert the input dates to proper datetime objects with shift times
  const shiftStart = moment.utc(`${fromDate}T${shift.startTime}`).toDate();
  const shiftEnd = moment.utc(`${toDate}T${shift.endTime}`).toDate();

  // Query to find any existing schedules for this guard that overlap
  const query: any = {
    guardId: new mongoose.Types.ObjectId(guardId),
    isCancel: 1, // Only check non-cancelled schedules
    $or: [
      // Check for schedules on the same date
      {
        fromDate: new Date(fromDate),
        toDate: new Date(toDate)
      }
    ]
  };

  // Exclude the current scheduling if we're updating
  if (schedulingId) {
    query._id = { $ne: new mongoose.Types.ObjectId(schedulingId) };
  }

  // Fetch all potentially conflicting schedules
  const conflicts = await Scheduling.find(query).populate("shiftId");

  for (const conflict of conflicts) {
    const existingShift: any = conflict.shiftId;
    if (!existingShift?.startTime || !existingShift?.endTime) continue;

    // Convert existing schedule times to proper datetime objects
    const existingStart = moment
      .utc(`${moment(conflict.fromDate).format("YYYY-MM-DD")}T${existingShift.startTime}`)
      .toDate();
    const existingEnd = moment
      .utc(`${moment(conflict.toDate).format("YYYY-MM-DD")}T${existingShift.endTime}`)
      .toDate();

    // Check for time overlap only
    const isOverlapping = (
      (shiftStart >= existingStart && shiftStart < existingEnd) || // New shift starts during existing shift
      (shiftEnd > existingStart && shiftEnd <= existingEnd) || // New shift ends during existing shift
      (shiftStart <= existingStart && shiftEnd >= existingEnd) // New shift completely contains existing shift
    );

    if (isOverlapping) {
      return true; // Conflict found
    }
  }

  return false; // No conflicts found
}

export default {
  createScheduling,
  getAllScheduling,
  updateScheduling,
  cancelScheduling,
  deleteScheduling,
};
