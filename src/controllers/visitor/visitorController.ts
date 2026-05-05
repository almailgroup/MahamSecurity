import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { Visitor } from "../../models/visitorModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import mongoose, { Types } from "mongoose";
import { getCompanyId } from "../../utils/helper/userHelper";
import { User } from "../../models/userModel";
import { Scheduling } from "../../models/schedulingModel";

export const createVisitor = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const { site, name, mobile, vehicleNo, purpose, notes, civilId, passportNumber } = req.body;
    const currentDate = new Date();
    const startOfDay = new Date(currentDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(currentDate.setHours(23, 59, 59, 999));
    const currentSchedule = await Scheduling.findOne({
      guardId: userId,
      isDeleted: 0,
      isCancel: 1,
      $or: [
        { fromDate: { $lte: startOfDay }, toDate: { $gte: endOfDay } },
        { fromDate: { $gte: startOfDay, $lte: endOfDay } },
        { toDate: { $gte: startOfDay, $lte: endOfDay } },
      ],
    });
    if (!currentSchedule) {
      return throwError("visitor.schedule_not_found", StatusCodes.NOT_FOUND);
    }
    if (String(currentSchedule.siteId) != String(site)) {
      return throwError("visitor.schedule_not_found", StatusCodes.NOT_FOUND);
    }

    // const now = new Date();
    // const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    // const rangeEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2, 23, 59, 59, 999));

    const checkInDate = new Date();
    // const checkOutDate = new Date();

    // if (checkInDate < todayStart) {
    //   return throwError("visitor.Check-in_date_cannot_be_in_the_past", StatusCodes.BAD_REQUEST);
    // }

    // if (checkInDate > checkOutDate) {
    //   return throwError("visitor.Check-in_must_be_before_or_equal_to_check-out", StatusCodes.BAD_REQUEST);
    // }

    // Check for overlapping visitor entry for same site and mobile
    // const overlappingVisitor = await Visitor.findOne({
    //   site,
    //   mobile,
    //   isDeleted: 0,
    //   $or: [
    //     {
    //       checkIn: { $lte: checkOutDate },
    //       checkOut: { $gte: checkInDate }
    //     }
    //   ]
    // });

    // if (overlappingVisitor) {
    //     return throwError("visitor.Overlapping_visitor_entry_exists", StatusCodes.BAD_REQUEST);
    // }
    // const overlappingSchedule = await Scheduling.findOne({
    //     siteId: site,
    //     fromDate: { $lte: checkOutDate },
    //     toDate: { $gte: checkInDate }
    // });

    // if (overlappingSchedule) {
    //     return throwError("visitor.Overlapping_site_scheduling_exists", StatusCodes.BAD_REQUEST);
    // }

    const visitor = await Visitor.create({
      name,
      mobile,
      checkIn: checkInDate,
      vehicleNo,
      purpose,
      notes,
      guard: userId,
      site,
      ...(typeof civilId === "string" && civilId.trim() !== ""
        ? { civilId: civilId.trim() }
        : {}),
      ...(typeof passportNumber === "string" && passportNumber.trim() !== ""
        ? { passportNumber: passportNumber.trim() }
        : {}),
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.Visitor_created", {
      visitor,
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

export const getVisitor = async (req: Request, res: Response) => {
  try {
    const { userType, _id } = req.user as UserPayload;
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const guardId = req.query.guardId as string;
    const siteId = req.query.siteId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const match: any = { isDeleted: 0 };
    if ([UserType.GUARD].includes(userType)) {
      match.guard = new Types.ObjectId(_id);
    } else if ([UserType.SITES].includes(userType)) {
      match.site = new Types.ObjectId(_id);
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      const companyId = await getCompanyId(req);
      const gaurdData = await User.find({
        companyId,
        userType: UserType.GUARD,
      });
      const guardIds = [...new Set(gaurdData.map((s) => s._id))];
      if (guardId && Types.ObjectId.isValid(guardId)) {
        const guardNewIds = [...new Set(gaurdData.map((s) => String(s._id)))];
        if (guardNewIds.includes(guardId)) {
          match.guard = new Types.ObjectId(guardId);
        } else {
          match.guard = "";
        }
      } else {
        match.guard = { $in: guardIds };
      }
      if (siteId && Types.ObjectId.isValid(siteId)) {
        const siteData = await User.find({
          companyId,
          userType: UserType.SITES,
        });
        const siteNewIds = [...new Set(siteData.map((s) => String(s._id)))];
        if (siteNewIds.includes(siteId)) {
          match.site = new Types.ObjectId(siteId);
        } else {
          match.site = "";
        }
      }
    } else {
      return throwError("visitor.visitor_data_not_found", StatusCodes.NOT_FOUND);
    }

    if (fromDate && toDate) {
      const queryStartDate = new Date(fromDate as string);
      const queryEndDate = new Date(toDate as string);
      queryStartDate.setHours(0, 0, 0, 0);
      queryEndDate.setHours(23, 59, 59, 999);
      match.checkIn = { $gte: queryStartDate, $lte: queryEndDate };
    }

    if (search) {
      match.$or = [
        { name: { $regex: search, $options: "i" } },
        { mobile: { $regex: search, $options: "i" } },
        { vehicleNo: { $regex: search, $options: "i" } },
        { civilId: { $regex: search, $options: "i" } },
        { passportNumber: { $regex: search, $options: "i" } },
        { notes: { $regex: search, $options: "i" } },
      ];
    }

    const pipeline: any[] = [
      { $match: match },
      {
        $lookup: {
          from: "users",
          localField: "guard",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },

      // Populate site details
      {
        $lookup: {
          from: "users",
          localField: "site",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
              },
            },
          ],
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },

      // Pagination and count facet
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $project: {
                // Exclude fields if necessary or include all fields
                createdAt: 0,
                updatedAt: 0,
                __v: 0,
                isDeleted: 0,
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const result = await Visitor.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page: page || 1,
      limit: limit || total,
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

export const updateVisitor = async (req: Request, res: Response) => {
  try {
    const {
      visitorId,
      name,
      mobile,
      checkIn,
      checkOut,
      vehicleNo,
      purpose,
      notes,
      civilId,
      passportNumber,
    } = req.body;
    const userId = (req.user as UserPayload)._id;

    const visitor = await Visitor.findOne({ _id: visitorId, guard: userId });
    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    const updatedMobile = mobile ?? visitor.mobile;
    const updatedCheckIn = checkIn ?? visitor.checkIn;
    const updatedCheckOut = checkOut ?? visitor.checkOut;

    const now = new Date();
    const todayStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
    );
    const rangeEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2, 23, 59, 59, 999)
    );

    const checkInDate = new Date(updatedCheckIn);
    const checkOutDate = new Date(updatedCheckOut);

    // if (checkInDate < todayStart) {
    //     return throwError("visitor.Check-in_date_cannot_be_in_the_past", StatusCodes.BAD_REQUEST);
    // }

    if (checkInDate > checkOutDate) {
      return throwError(
        "visitor.Check-in_must_be_before_or_equal_to_check-out",
        StatusCodes.BAD_REQUEST
      );
    }

    // Overlapping visitor entries (excluding current one)
    // const overlappingVisitor = await Visitor.findOne({
    //   _id: { $ne: visitorId }, // exclude current visitor
    //   mobile: updatedMobile,
    //   isDeleted: 0,
    //   $or: [
    //     {
    //       checkIn: { $lte: checkOutDate },
    //       checkOut: { $gte: checkInDate }
    //     }
    //   ]
    // });

    // if (overlappingVisitor) {
    //     return throwError("visitor.Overlapping_visitor_entry_exists", StatusCodes.BAD_REQUEST);
    // }

    // // Scheduling conflict check
    // const overlappingSchedule = await Scheduling.findOne({
    //     fromDate: { $lte: checkOutDate },
    //     toDate: { $gte: checkInDate }
    // });

    // if (overlappingSchedule) {
    //     return throwError("visitor.Overlapping_site_scheduling_exists", StatusCodes.BAD_REQUEST);
    // }

    // Update fields
    if (name !== undefined) visitor.name = name;
    if (mobile !== undefined) visitor.mobile = mobile;
    if (checkIn !== undefined) visitor.checkIn = checkIn;
    if (checkOut !== undefined) visitor.checkOut = checkOut;
    if (vehicleNo !== undefined) visitor.vehicleNo = vehicleNo;
    if (purpose !== undefined) visitor.purpose = purpose;
    if (notes !== undefined) visitor.notes = notes;
    if (civilId !== undefined) {
      visitor.civilId =
        typeof civilId === "string" && civilId.trim() !== "" ? civilId.trim() : undefined;
    }
    if (passportNumber !== undefined) {
      visitor.passportNumber =
        typeof passportNumber === "string" && passportNumber.trim() !== ""
          ? passportNumber.trim()
          : undefined;
    }
    await visitor.save();
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_updated", {
      visitor,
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

export const deleteVisitor = async (req: Request, res: Response) => {
  try {
    const visitorId = req.query.visitorId as string;
    const visitor = await Visitor.findOne({ _id: visitorId }).populate("guard", "companyId");
    const userType = (req.user as UserPayload).userType;
    const userId = (req.user as UserPayload)._id;
    const companyId: any = await getCompanyId(req);
    if (!mongoose.Types.ObjectId.isValid(visitorId)) {
      return throwError("validation.visitor_id_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
    }
    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    if (visitor.isDeleted === 1) {
      return throwError("visitor.visitor_already_deleted", StatusCodes.BAD_REQUEST);
    }
    if ([UserType.GUARD].includes(userType)) {
      if (String(userId) != String((visitor.guard as any)._id)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else if ([UserType.SITES].includes(userType)) {
      if (String(userId) != String(visitor.site)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      if (String(companyId) != String((visitor.guard as any).companyId)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    visitor.isDeleted = 1;
    await visitor.save();
    return prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_deleted");
  } catch (error: any) {
    const message = error?.message || "error.internal_server_error";
    const statusCode = error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR;

    return prepareErrorResponse(req, res, message, statusCode);
  }
};

export const getVisitorDetails = async (req: Request, res: Response) => {
  try {
    const { _id } = req.query;
    const userType = (req.user as UserPayload).userType;
    const userId = (req.user as UserPayload)._id;
    const companyId: any = await getCompanyId(req);
    if (!mongoose.Types.ObjectId.isValid(_id as string)) {
      return throwError("validation.visitor_id_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
    }
    const visitor = await Visitor.findOne({ _id: _id, isDeleted: 0 })
      .populate({
        path: "guard",
        select: "name email mobile profileImage companyId",
      })
      .populate({
        path: "site",
        select: "name email mobile profileImage",
      });

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    if ([UserType.GUARD].includes(userType)) {
      if (String(userId) != String((visitor.guard as any)._id)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else if ([UserType.SITES].includes(userType)) {
      if (String(userId) != String((visitor.site as any)._id)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      if (String(companyId) != String((visitor.guard as any).companyId)) {
        return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
      }
    } else {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_details", {
      visitor,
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

export default {
  createVisitor,
  getVisitor,
  updateVisitor,
  deleteVisitor,
  getVisitorDetails,
};
