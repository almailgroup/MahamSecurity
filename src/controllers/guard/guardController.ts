import { Request, Response } from "express";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import { checkUserExists, findCompanyGuardById, getCompanyId } from "../../utils/helper/userHelper";
import mongoose, { Types } from "mongoose";
import { deleteGuardPayload } from "../../utils/interface/guard";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";

// Create gaurd
async function createGuard(req: Request, res: Response) {
  try {
    const companyIdFromUser = await getCompanyId(req);
    const { name, email, mobile, password, language, address, city, state, country, street, zipcode, countryId, stateId, cityId, coordinates, gender, dateOfBirth, height, weight, guardType, joinDate, guardDocument, notes } = req.body;

    // Validate mobile number
    const phoneCheck = checkValidPhoneNumber(mobile);
    if (!phoneCheck)
      throwError(
        "validation.mobile_invalid",
        StatusCodes.UNPROCESSABLE_ENTITY
      );

    // Check if email or mobile already exists
    await checkUserExists(email, mobile);

    const hashedPassword = bcryptPassword(password);

    // User creation payload
    const userPayload = {
      name, email, mobile,
      userType: UserType.GUARD,
      password: hashedPassword,
      companyId: companyIdFromUser,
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
    const companyIdFromUser = await getCompanyId(req);
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();

    const matchStage: any = {
      "user.companyId": companyIdFromUser,
      "user.isActive": 1,
      "user.isDeleted": 0
    };

    // Add search conditions if `search` is provided
    if (search) {
      const searchRegex = { $regex: search, $options: "i" };
      matchStage["$or"] = [
        { "user.name": searchRegex },
        // { "user.email": searchRegex },
        { "user.mobile": searchRegex },
        { "user.address.fullAddress": searchRegex },
        { "user.address.city": searchRegex },
        { "user.address.state": searchRegex },
        { "user.address.country": searchRegex },
        { "user.address.street": searchRegex },
      ];
    }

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
        $facet: {
          data: [
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit },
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
                userId: "$user._id",
                name: "$user.name",
                email: "$user.email",
                mobile: "$user.mobile",
                profileImage: "$user.profileImage",
                address: "$user.address",
                isActive: "$user.isActive",
                "guardType._id": 1,
                "guardType.title": 1,
              }
            }
          ],
          total: [
            { $count: "count" }
          ]
        }
      },
    ];

    const result = await Guard.aggregate(pipeline);
    const guards = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, guards, {
      total,
      page,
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
    const companyIdFromUser: any = await getCompanyId(req);
    const { guardId, name, email, mobile, language, address, city, state, country, street, zipcode, countryId, stateId, cityId, coordinates, gender, dateOfBirth, height, weight, guardType, joinDate, guardDocument, notes } = req.body;

    // Find guard
    const guard = await findCompanyGuardById(guardId, companyIdFromUser);
    if (!guard) {
      throwError(
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    // Find user
    const { _id: userId } = guard.user as unknown as { _id: Types.ObjectId };
    const user = await User.findOne({ _id: userId, isDeleted: 0, isActive: 1 });
    if (!user) {
      throwError("guard.User_not_found", StatusCodes.NOT_FOUND);
    }

    // Check if email or mobile already exists if provided
    if (email || mobile) {
      await checkUserExists(email, mobile);
    }

    // Validate mobile number
    if (mobile) {
      const phoneCheck = checkValidPhoneNumber(mobile);
      if (!phoneCheck)
        throwError(
          "validation.mobile_invalid",
          StatusCodes.UNPROCESSABLE_ENTITY
        );
    }

    // Prepare address fields to update
    const addressFields: any = {};
    if (address !== undefined) addressFields.fullAddress = address;
    if (city !== undefined) addressFields.city = city;
    if (state !== undefined) addressFields.state = state;
    if (country !== undefined) addressFields.country = country;
    if (street !== undefined) addressFields.street = street;
    if (zipcode !== undefined) addressFields.zipCode = zipcode;

    // Merge with existing address
    const mergedAddress = Object.keys(addressFields).length
      ? { address: { ...(user.address || {}), ...addressFields } }
      : {};

    // Separate data for User model
    const userUpdateData = Object.fromEntries(
      Object.entries({
        name, email, mobile, ...mergedAddress, countryId, stateId, cityId, coordinates
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    );

    // Separate data for Guard model
    const guardUpdateData = Object.fromEntries(
      Object.entries({
        gender, dateOfBirth, height, weight, language, guardType, joinDate, guardDocument, notes
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    );

    // Update both Guard and User in parallel
    await Promise.all([
      Guard.findByIdAndUpdate(guardId, { $set: guardUpdateData }),
      User.findByIdAndUpdate(userId, { $set: userUpdateData })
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
    const companyIdFromUser: any = await getCompanyId(req);

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(guardId)) {
      return res.status(400).json({ message: req.t("guard.Invalid_guard_id") });
    }

    const guard = await findCompanyGuardById(guardId, companyIdFromUser);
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

async function updateGaurdStatus(req: Request, res: Response) {
  try {
    const { guardId, isActive } = req.body;
    const companyIdFromUser: any = await getCompanyId(req);

    // Find guard
    const guard = await Guard.findOne({
      _id: guardId,
    }).populate({
      path: "user",
      match: {
        companyId: new Types.ObjectId(companyIdFromUser),
        isDeleted: 0,
      },
      select: "_id",
    });
    if (!guard) {
      throwError(
        "guard.Guard_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    // Find guard user
    const { _id: userId } = guard.user as unknown as { _id: Types.ObjectId };
    let user = await User.findOne({
      _id: new Types.ObjectId(userId),
      companyId: companyIdFromUser,
      userType: UserType.GUARD,
      isDeleted: 0
    });
    if (!user)
      return throwError("user.user_not_found", StatusCodes.UNAUTHORIZED);

    if (user.isActive === isActive) {
      return throwError(
        isActive === 1 ? "guard.Already_activated" : "guard.Already_deactivated",
        StatusCodes.BAD_REQUEST
      );
    }
    user.isActive = isActive;
    await user.save();

    const message =
      isActive === 1
        ? "guard.Activated_successfully"
        : "guard.Deactivated_successfully";

    return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error.message || "error.internal_server_error",
      error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default {
  createGuard,
  getAllGuards,
  updateGuard,
  deleteGuard,
  updateGaurdStatus
};