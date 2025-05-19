import { Request, Response } from "express";
import { Scheduling } from "../../models/schedulingModel";
import { StatusCodes } from "http-status-codes";
import mongoose, { Types } from "mongoose";
import { getCompanyId } from "../../utils/helper/userHelper";
import {
  prepareErrorResponse,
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
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const companyId = req.query.companyId as string;
    const guardId = req.query.guardId as string;
    const siteId = req.query.siteId as string;
    const shiftId = req.query.shiftId as string;
    const isCancel = req.query.isCancel as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    const match: any = {};

    if (companyId && Types.ObjectId.isValid(companyId))
      match.companyId = new Types.ObjectId(companyId);
    if (guardId && Types.ObjectId.isValid(guardId))
      match.guardId = new Types.ObjectId(guardId);
    if (siteId && Types.ObjectId.isValid(siteId))
      match.siteId = new Types.ObjectId(siteId);
    if (shiftId && Types.ObjectId.isValid(shiftId))
      match.shiftId = new Types.ObjectId(shiftId);
    if (isCancel !== undefined) match.isCancel = isCancel === "true";
    if (fromDate || toDate) {
      match.fromDate = {};
      if (fromDate) match.fromDate.$gte = new Date(fromDate);
      if (toDate) match.fromDate.$lte = new Date(toDate);
    }

    const pipeline: any[] = [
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

    return res.status(200).json({
      success: true,
      data,
      pagination: {
        total,
        page,
        limit,
      },
    });
  } catch (error: any) {
    return prepareErrorResponse(req, res, error.message, error.statusCode);
  }
}

// ✅ Update Scheduling
async function updateScheduling(req: Request, res: Response) {
  try {
    const { schedulingId, shiftId, guardId, siteId, fromDate, toDate } =
      req.body;

    const scheduling = await Scheduling.findById(schedulingId);
    if (!scheduling)
      return throwError("scheduling.Not_found", StatusCodes.NOT_FOUND);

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
      "scheduling.Updated"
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
  schedulingId,
}: CheckConflictOptions): Promise<boolean> {
  // Get current shift details
  const shift = await Shifting.findById(shiftId);

  const shiftStart = moment.utc(`${fromDate}T${shift.startTime}`).toDate();
  const shiftEnd = moment.utc(`${fromDate}T${shift.endTime}`).toDate();

  const query: any = {
    guardId: new mongoose.Types.ObjectId(guardId),
    isCancel: 1,
    fromDate: { $lte: new Date(fromDate) },
    toDate: { $gte: new Date(fromDate) },
  };

  if (schedulingId) {
    query._id = { $ne: new mongoose.Types.ObjectId(schedulingId) }; // exclude current one
  }

  const conflict = await Scheduling.findOne(query).populate("shiftId");

  if (conflict) {
    const existingShift: any = conflict.shiftId;
    const existingStart = moment
      .utc(`${fromDate}T${existingShift.startTime}`)
      .toDate();
    const existingEnd = moment
      .utc(`${fromDate}T${existingShift.endTime}`)
      .toDate();

    const isOverlapping = shiftStart < existingEnd && shiftEnd > existingStart;
    if (isOverlapping) return true;
  }

  return false;
}

export default {
  createScheduling,
  getAllScheduling,
  updateScheduling,
  cancelScheduling,
  deleteScheduling,
};
