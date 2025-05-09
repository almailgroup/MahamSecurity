import { Request, Response } from "express";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";

export const createGuard = async (req: Request, res: Response) => {
  try {
    const { user, name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate, guardDocument, city, state, country, zipcode, address, notes } = req.body;
    // Create guard
    const guard = await Guard.create({ user, name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate, guardDocument, city, state, country, zipcode, address, notes });
    // Populate user and guardType info
    const populatedGuard = await Guard.findById(guard._id)
      .populate("user", "firstName lastName email mobile profileImage address")
      .populate("guardType", "title isActive isDeleted")
      .lean();
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_created", populatedGuard)
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAllGuards = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const [guards, total] = await Promise.all([
      Guard.find({})
        .skip(skip)
        .limit(limit)
        .populate("user", "firstName lastName email mobile profileImage address")
        .populate("guardType", "title isActive isDeleted")
        .lean(),
      Guard.countDocuments(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return await preparePaginationResponse(StatusCodes.OK, req, res, guards, { total, page, totalPages, limit });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateGuard = async (req: Request, res: Response) => {
  try {
    const { guardId, user, name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate, guardDocument, city, state, country, zipcode, address, notes } = req.body;
    const updatedGuard = await Guard.findByIdAndUpdate(guardId, { user, name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate, guardDocument, city, state, country, zipcode, address, notes }, { new: true })
      .populate("user", "firstName lastName email mobile profileImage address")
      .populate("guardType", "title isActive isDeleted")
      .lean();

    return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_updated", updatedGuard);
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const deleteGuard = async (req: Request, res: Response) => {
  try {
    const { guardId } = req.body;
    const guard = await Guard.findById(guardId);
    if (!guard) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }
    if (guard.isDeleted === 1) {
      return throwError("guard.Guard_already_deleted", StatusCodes.BAD_REQUEST);
    }
    guard.isDeleted = 1;
    await guard.save();
    return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_deleted");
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
  createGuard,
  getAllGuards,
  updateGuard,
  deleteGuard,
};