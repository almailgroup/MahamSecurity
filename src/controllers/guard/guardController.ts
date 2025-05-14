import { Request, Response } from "express";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import { findCompanyGuardById } from "../../utils/helper/userHelper";
import mongoose, { Types } from "mongoose";
import { deleteGuardPayload } from "../../utils/interface/guard";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";

// Create gaurd
async function createGuard(req: Request, res: Response) {
  try {
    const { _id: companyId } = req.user;
    const { name, email, mobile, password, language, address, city, state, country, street, zipcode, countryId, stateId, cityId, coordinates, gender, dateOfBirth, height, weight, guardType, joinDate, guardDocument, notes } = req.body;

    const phoneCheck = checkValidPhoneNumber(mobile);
    if (!phoneCheck)
      throwError(
        "validation.mobile_invalid",
        StatusCodes.UNPROCESSABLE_ENTITY
      );

    // Check if email or mobile already exists
    const existingUser = await User.findOne({
      $or: [{ email: email }, { mobile: mobile }],
    });

    if (existingUser) {
      throwError(
        "validation.user_already_exists",
        StatusCodes.UNPROCESSABLE_ENTITY
      );
    }
    const hashedPassword = bcryptPassword(password);

    // User creation payload
    const userPayload = {
      name, email, mobile,
      userType: UserType.GUARD,
      password: hashedPassword,
      companyId: companyId,
      countryId, stateId, cityId,
      coordinates,
      address: { fullAddress: address, city, state, country, street, zipCode: zipcode, },
    };

    // Create user
    const user = await User.create(userPayload);

    // Guard creation payload
    const guardPayload = {
      user: user._id,
      gender,
      dateOfBirth,
      height, weight,
      language,
      guardType,
      joinDate,
      guardDocument,
      notes,
    };

    // Create guard
    await Guard.create(guardPayload);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard.Guard_created"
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

// Company wise Get all guard
async function getAllGuards(req: Request, res: Response) {
  try {
    const { _id: companyId } = req.user;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    const matchStage = {
      "user.companyId": companyId,
      "user.isActive": 1,
      "user.isDeleted": 0
    };

    const pipeline: any[] = [
      {
        $lookup: {
          from: "users",
          localField: "user",
          foreignField: "_id",
          as: "user"
        }
      },
      { $unwind: "$user" },
      {
        $match: matchStage
      },
      {
        $lookup: {
          from: "guardtypes",
          localField: "guardType",
          foreignField: "_id",
          as: "guardType"
        }
      },
      {
        $unwind: {
          path: "$guardType",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $project: {
          gender: 1,
          dateOfBirth: 1,
          height: 1,
          weight: 1,
          joinDate: 1,
          guardDocument: 1,
          notes: 1,
          createdAt: 1,
          updatedAt: 1,
          "userId": "$user._id",
          "name": "$user.name",
          "email": "$user.email",
          "mobile": "$user.mobile",
          "profileImage": "$user.profileImage",
          "address": "$user.address",
          "guardType._id": 1,
          "guardType.title": 1,
        }
      },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: limit }
    ];

    const [guards, countResult] = await Promise.all([
      Guard.aggregate(pipeline),
      Guard.aggregate([
        {
          $lookup: {
            from: "users",
            localField: "user",
            foreignField: "_id",
            as: "user"
          }
        },
        { $unwind: "$user" },
        {
          $match: matchStage
        },
        { $count: "total" }
      ])
    ]);

    const total = countResult[0]?.total || 0;
    const totalPages = Math.ceil(total / limit);

    return await preparePaginationResponse(StatusCodes.OK, req, res, guards, {
      total,
      page,
      totalPages,
      limit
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

// Update Gaurd
async function updateGuard(req: Request, res: Response) {
  try {
    const { _id: companyId } = req.user;
    const { guardId, name, email, mobile, language, address, city, state, country, street, zipcode, countryId, stateId, cityId, coordinates, gender, dateOfBirth, height, weight, guardType, joinDate, guardDocument, notes } = req.body;

    if (mobile) {
      const phoneCheck = checkValidPhoneNumber(mobile);
      if (!phoneCheck)
        throwError(
          "validation.mobile_invalid",
          StatusCodes.UNPROCESSABLE_ENTITY
        );
    }

    const guard = await findCompanyGuardById(guardId, companyId);
    if (!guard) {
      throwError(
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }
    const { _id: userId } = guard.user as unknown as { _id: Types.ObjectId };

    // Separate data for Guard model
    const guardUpdateData = Object.fromEntries(
      Object.entries({
        gender,
        dateOfBirth,
        height,
        weight,
        language,
        guardType,
        joinDate,
        guardDocument,
        notes
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    );

    // Separate data for User model
    const userUpdateData = Object.fromEntries(
      Object.entries({
        name, email, mobile,
        city, state, country, street, zipcode, address,
        countryId, stateId, cityId, coordinates
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    );

    // Update both Guard and User in parallel
    await Promise.all([
      Guard.findByIdAndUpdate(guardId, guardUpdateData),
      User.findByIdAndUpdate(userId, userUpdateData)
    ]);

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_updated");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// Delete guard
async function deleteGuard(req: Request, res: Response) {
  try {
    const { guardId } = <deleteGuardPayload>req.query;
    const { _id: companyId } = req.user;

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(guardId)) {
      return res.status(400).json({ message: req.t("guard.Invalid_guard_id") });
    }

    const guard = await findCompanyGuardById(guardId, companyId);
    if (!guard) {
      throwError(
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    const { _id: userId } = guard.user as unknown as { _id: Types.ObjectId };
    let user = await User.findOne({ _id: new Types.ObjectId(userId), isActive: 1 });
    if (!user)
      return throwError("user.user_not_found", StatusCodes.UNAUTHORIZED);

    if (user.isDeleted === 1) {
      return throwError("guard.Guard_already_deleted", StatusCodes.BAD_REQUEST);
    }
    user.isDeleted = 1;
    await user.save();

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