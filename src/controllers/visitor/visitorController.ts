import { StatusCodes } from "http-status-codes";
import { Request, Response } from "express";
import { Visitor, VisitorVehicle } from "../../models/visitorModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import mongoose, { Types } from "mongoose";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { User } from "../../models/userModel";
import { Scheduling } from "../../models/schedulingModel";
import moment from "moment-timezone";
import {
  createVisitorDocument,
  isObjectIdString,
  isVisitorDocumentInput,
  removeVisitorDocuments,
} from "../../utils/helper/visitorDocumentHelper";
import {
  generateUniquePassId,
  resolveVisitorVehiclesForCreate,
  resolveVisitorVehiclesForUpdate,
} from "../../utils/helper/visitorHelper";
import { VisitorScanHistory } from "../../models/visitorScanHistoryModel";

export const createVisitor = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const {
      site,
      name,
      mobile,
      email,
      purpose,
      notes,
      civilId,
      passportNumber,
      documentImage,
      hasVehicle: hasVehicleInput,
      vehicles,
      checkIn,
    } = req.body;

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

    const checkInDate = checkIn ? new Date(checkIn) : new Date();

    if (!isVisitorDocumentInput(documentImage)) {
      return throwError("attendance.Check_in_image_required", StatusCodes.BAD_REQUEST);
    }

    const hasVehicle = hasVehicleInput !== undefined ? Boolean(hasVehicleInput) : true;
    const documentImageId = await createVisitorDocument(userId, documentImage);

    let resolvedVehicles: VisitorVehicle[] = [];
    if (hasVehicle) {
      resolvedVehicles = await resolveVisitorVehiclesForCreate(userId, vehicles);
    }

    const passId = await generateUniquePassId();

    await Visitor.create({
      name,
      mobile,
      checkIn: checkInDate,
      purpose,
      notes,
      guard: userId,
      site,
      documentImage: documentImageId,
      hasVehicle,
      vehicles: resolvedVehicles,
      visitorPassId: passId,
      ...(typeof email === "string" && email.trim() !== "" ? { email: email.trim() } : {}),
      ...(typeof civilId === "string" && civilId.trim() !== ""
        ? { civilId: civilId.trim() }
        : {}),
      ...(typeof passportNumber === "string" && passportNumber.trim() !== ""
        ? { passportNumber: passportNumber.trim() }
        : {}),
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.Visitor_created");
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
      // Find all visitor IDs where this guard scanned (in VisitorScanHistory)
      const scannedHistories = await VisitorScanHistory.find({
        scannedBy: new Types.ObjectId(_id),
      }).select("visitor").lean();
      const scannedVisitorIds = scannedHistories.map((h) => h.visitor);

      match.$or = [
        { guard: new Types.ObjectId(_id) },
        { _id: { $in: scannedVisitorIds } },
      ];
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
      email,
      checkIn,
      checkOut,
      purpose,
      notes,
      civilId,
      passportNumber,
      documentImage,
      hasVehicle,
      vehicles,
    } = req.body;
    const userId = (req.user as UserPayload)._id;
    const companyId = await getCompanyId(req);
    const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));

    const visitor = await Visitor.findOne({ _id: visitorId, guard: userId });
    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    const updatedCheckIn =
      checkIn !== undefined ? moment.tz(checkIn, companyTimezone).utc().toDate() : visitor.checkIn;
    const updatedCheckOut =
      checkOut !== undefined
        ? checkOut
          ? moment.tz(checkOut, companyTimezone).utc().toDate()
          : null
        : visitor.checkOut;

    if (updatedCheckIn && updatedCheckOut && updatedCheckIn > updatedCheckOut) {
      return throwError(
        "visitor.Check-in_must_be_before_or_equal_to_check-out",
        StatusCodes.BAD_REQUEST
      );
    }

    // Update fields
    if (name !== undefined) visitor.name = name;
    if (mobile !== undefined) visitor.mobile = mobile;
    if (checkIn !== undefined) visitor.checkIn = updatedCheckIn;
    if (checkOut !== undefined) visitor.checkOut = updatedCheckOut;
    if (purpose !== undefined) visitor.purpose = purpose;
    if (notes !== undefined) visitor.notes = notes;
    if (email !== undefined) {
      visitor.email =
        typeof email === "string" && email.trim() !== "" ? email.trim() : undefined;
    }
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
    if (documentImage !== undefined) {
      if (isVisitorDocumentInput(documentImage)) {
        // New file — remove old doc only if one exists, then create new
        if (visitor.documentImage) {
          await removeVisitorDocuments(userId, [String(visitor.documentImage)]);
        }
        visitor.documentImage = await createVisitorDocument(userId, documentImage);
      } else if (typeof documentImage === "string" && isObjectIdString(documentImage)) {
        if (documentImage !== String(visitor.documentImage)) {
          // ObjectId sent but doesn't match current — treat as invalid
          return throwError("visitor.invalid_document_image", StatusCodes.BAD_REQUEST);
        }
        // else: matches current doc → unchanged, do nothing
      } else {
        return throwError("visitor.invalid_document_image", StatusCodes.BAD_REQUEST);
      }
    }

    // vehicles + hasVehicle: false together is a conflict — false wins, skip vehicle processing
    if (hasVehicle === false && vehicles !== undefined) {
      // hasVehicle: false takes priority — just clear everything, ignore vehicles array
      const existingVehicleDocIds = (visitor.vehicles || []).map((v) => String(v.vehicleImage));
      await removeVisitorDocuments(userId, existingVehicleDocIds);
      visitor.vehicles = [];
      visitor.hasVehicle = false;
    } else {
      // vehicles is in body → must be non-empty, full replace (delete old, add new)
      if (vehicles !== undefined) {
        if (!Array.isArray(vehicles) || vehicles.length === 0) {
          return throwError("validation.vehicle_no_required", StatusCodes.BAD_REQUEST);
        }
        const existingVehicleDocIds = (visitor.vehicles || []).map((v) => String(v.vehicleImage));
        await removeVisitorDocuments(userId, existingVehicleDocIds);
        const newVehicles = await resolveVisitorVehiclesForUpdate(userId, vehicles);
        visitor.vehicles = newVehicles;
        // auto-set hasVehicle true when vehicles are provided
        visitor.hasVehicle = true;
      }

      // hasVehicle is independent — if false, wipe all vehicles
      if (hasVehicle !== undefined) {
        visitor.hasVehicle = hasVehicle;
        if (hasVehicle === false) {
          const remainingVehicleDocIds = (visitor.vehicles || []).map((v) => String(v.vehicleImage));
          await removeVisitorDocuments(userId, remainingVehicleDocIds);
          visitor.vehicles = [];
        }
      }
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
    const rawId = req.params.id;
    const visitorId = Array.isArray(rawId) ? rawId[0] : rawId;

    if (!visitorId || !mongoose.Types.ObjectId.isValid(visitorId)) {
      return throwError("validation.visitor_id_invalid", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    const visitor = await Visitor.findOne({ _id: visitorId }).populate("guard", "companyId");
    const userType = (req.user as UserPayload).userType;
    const userId = (req.user as UserPayload)._id;
    const companyId: any = await getCompanyId(req);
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
    const { id: _id } = req.params;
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
      })
      .populate({
        path: "documentImage",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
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

    const visitorDetails = visitor.toObject();
    if (!visitorDetails.hasVehicle) {
      visitorDetails.vehicles = [];
    }

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "visitor.visitor_details", {
      visitor: visitorDetails,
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

export const scanVisitorQR = async (req: Request, res: Response) => {
  try {
    const userId = (req.user as UserPayload)._id;
    const { visitorId, location } = req.body;

    const queryFilter = mongoose.Types.ObjectId.isValid(visitorId)
      ? { _id: visitorId, isDeleted: 0 }
      : { visitorPassId: visitorId, isDeleted: 0 };

    const visitor = await Visitor.findOne(queryFilter)
      .populate({
        path: "documentImage",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
      });

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    const userPayload = req.user as UserPayload;
    if (userPayload.userType === UserType.GUARD) {
      const currentDate = new Date();
      const activeSchedule = await Scheduling.findOne({
        guardId: userId,
        siteId: visitor.site,
        fromDate: { $lte: currentDate },
        toDate: { $gte: currentDate },
        isDeleted: 0,
        isCancel: 1,
      });

      if (!activeSchedule) {
        return throwError("visitor.not_authorized_to_scan", StatusCodes.FORBIDDEN);
      }
    }

    const scanHistory = await VisitorScanHistory.create({
      visitor: visitor._id,
      scannedBy: userId,
      location,
    });

    const movementHistory = await VisitorScanHistory.find({ visitor: visitor._id })
      .populate({
        path: "scannedBy",
        select: "name userType",
      })
      .sort({ createdAt: -1 })
      .lean();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "visitor.visitor_scan_recorded",
      {
        scanHistory,
        visitor,
        movementHistory,
      }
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

export const getVisitorScanHistory = async (req: Request, res: Response) => {
  try {
    const { id: visitorId } = req.params;
    const visitorIdString = visitorId as string;

    const queryFilter = mongoose.Types.ObjectId.isValid(visitorIdString)
      ? { _id: visitorIdString, isDeleted: 0 }
      : { visitorPassId: visitorIdString, isDeleted: 0 };

    const visitor = await Visitor.findOne(queryFilter)
      .populate({
        path: "guard",
        select: "name email mobile profileImage companyId",
      })
      .populate({
        path: "site",
        select: "name email mobile profileImage",
      })
      .populate({
        path: "documentImage",
        select: "fileUrl fileType fileSize",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
      });

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    const movementHistory = await VisitorScanHistory.find({ visitor: visitor._id })
      .populate({
        path: "scannedBy",
        select: "name userType",
      })
      .sort({ createdAt: -1 })
      .lean();

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "visitor.visitor_history_fetched",
      {
        visitor,
        movementHistory,
      }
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

export const getPublicVisitorPass = async (req: Request, res: Response) => {
  try {
    const { id: visitorId } = req.params;
    const visitorIdString = visitorId as string;

    const queryFilter = mongoose.Types.ObjectId.isValid(visitorIdString)
      ? { _id: visitorIdString, isDeleted: 0 }
      : { visitorPassId: visitorIdString, isDeleted: 0 };

    const visitor = await Visitor.findOne(queryFilter)
      .populate({
        path: "site",
        select: "name email mobile profileImage",
      })
      .populate({
        path: "vehicles.vehicleImage",
        select: "fileUrl fileType fileSize",
      })
      .select("name email mobile checkIn checkOut visitorPassId purpose hasVehicle vehicles site");

    if (!visitor) {
      return throwError("visitor.visitor_not_found", StatusCodes.NOT_FOUND);
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "visitor.visitor_history_fetched",
      {
        visitor,
      }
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

export default {
  createVisitor,
  getVisitor,
  updateVisitor,
  deleteVisitor,
  getVisitorDetails,
  scanVisitorQR,
  getVisitorScanHistory,
  getPublicVisitorPass,
};
