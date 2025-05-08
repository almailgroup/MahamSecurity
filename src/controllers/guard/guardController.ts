import { Request, Response } from "express";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { AppString } from "../../utils/common/AppString";
import { preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";

export const createGuard = async (req: Request, res: Response) => {
  try {
    const { user,name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate,guardDocument, city, state, country, zipcode, address, notes } = req.body;
    // Create guard
    const guard = await Guard.create({ user,name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate,guardDocument, city, state, country, zipcode, address, notes });
    // Populate user and guardType info
    const populatedGuard = await Guard.findById(guard._id)
      .populate("user", "firstName lastName email mobile profileImage address")
      .populate("guardType", "title isActive isDeleted")
      .lean();
    return await prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Guard_created, populatedGuard)
  } catch (error) {
    console.error("Error creating guard:", error);
    res.status(500).json({ message: AppString.Guard_server_error, error });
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
  } catch (error) {
    console.error("Error fetching guards:", error);
    res.status(500).json({ message: AppString.Guard_server_error, error });
  }
};

export const updateGuard = async (req: Request, res: Response) => {
  try {
    const { guardId, user,name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate,guardDocument, city, state, country, zipcode, address, notes } = req.body;
    const updatedGuard = await Guard.findByIdAndUpdate(guardId, { user,name, email, mobile, profileImage, gender, dateOfBirth, height, weight, language, guardType, joinDate,guardDocument, city, state, country, zipcode, address, notes }, { new: true })
      .populate("user", "firstName lastName email mobile profileImage address")
      .populate("guardType", "title isActive isDeleted")
      .lean();

    return prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Guard_updated, updatedGuard);
  } catch (error) {
    console.error("Error updating guard:", error);
    res.status(500).json({ message: AppString.Guard_server_error, error });
  }
};

export const deleteGuard = async (req: Request, res: Response) => {
  try {
    const { guardId } = req.body;
    const guard = await Guard.findById(guardId);
    if (!guard) {
      return res.status(404).json({ message: "Guard not found" });
    }
    if (guard.isDeleted === 1) {
      return res.status(400).json({ message: "Guard already deleted" });
    }
    guard.isDeleted = 1;
    await guard.save();
    return prepareSuccessResponse(StatusCodes.OK, req, res, AppString.Guard_deleted);
  } catch (error) {
    console.error("Error deleting guard:", error);
    res.status(500).json({ message: AppString.Guard_server_error, error });
  }
};