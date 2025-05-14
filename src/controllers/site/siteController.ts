import { Request, Response } from "express";
import { UserType } from "../../utils/enum";
import { User } from "../../models/userModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import mongoose from "mongoose";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";

// Create site
async function createSite(req: Request, res: Response) {
    try {
        const { _id: companyId } = req.user;
        const { name, email, mobile, password, address, city, state, country, street, zipcode, countryId, stateId, cityId, coordinates } = req.body;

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
            userType: UserType.SITES,
            password: hashedPassword,
            companyId: companyId,
            countryId, stateId, cityId,
            coordinates,
            address: { fullAddress: address, city, state, country, street, zipCode: zipcode, },
        };

        await User.create(userPayload);
        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "site.Site_created",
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

// Company wise get all sites
async function getAllSites(req: Request, res: Response) {
    try {
        const { _id: companyId } = req.user;
        const page = parseInt(req.query.page as string) || 1;
        const limit = parseInt(req.query.limit as string) || 10;
        const skip = (page - 1) * limit;

        const matchStage = {
            userType: UserType.SITES,
            companyId: companyId,
            isActive: 1,
            isDeleted: 0
        };

        const pipeline: any[] = [
            { $match: matchStage },
            {
                $project: {
                    name: 1,
                    email: 1,
                    mobile: 1,
                    profileImage: 1,
                    address: 1,
                    createdAt: 1,
                    updatedAt: 1
                }
            },
            { $sort: { createdAt: -1 } },
            { $skip: skip },
            { $limit: limit }
        ];

        const [sites, countResult] = await Promise.all([
            User.aggregate(pipeline),
            User.aggregate([
                { $match: matchStage },
                { $count: "total" }
            ])
        ]);

        const total = countResult[0]?.total || 0;
        const totalPages = Math.ceil(total / limit);

        return await preparePaginationResponse(StatusCodes.OK, req, res, sites, {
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
}

// Update site
async function updateSite(req: Request, res: Response) {
    try {
        const { siteId, name, email, mobile, address, city, state, country, street, zipcode, countryId, stateId, cityId, coordinates } = req.body;
        const { _id: companyId } = req.user;

        if (mobile) {
            const phoneCheck = checkValidPhoneNumber(mobile);
            if (!phoneCheck)
                throwError(
                    "validation.mobile_invalid",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );
        }
        if (!mongoose.Types.ObjectId.isValid(siteId)) {
            return throwError("site.Invalid_site_id", StatusCodes.BAD_REQUEST);
        }

        const user = await User.findOne({ _id: siteId, companyId, userType: UserType.SITES });

        if (!user) {
            return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        }

        const updateData = Object.fromEntries(
            Object.entries({
                name, email, mobile, city, state, country, street, zipcode, address, countryId, stateId, cityId, coordinates
            }).filter(([_, v]) => v !== undefined && v !== null && v !== "")
        );

        if (Object.keys(updateData).length) {
            await User.findByIdAndUpdate(siteId, updateData);
        }

        return prepareSuccessResponse(StatusCodes.OK, req, res, "site.Site_updated");
    } catch (error: any) {
        return prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

// Delete site
async function deleteSite(req: Request, res: Response) {
    try {
        const { siteId } = req.query;
        const { _id: companyId } = req.user;

        if (!mongoose.Types.ObjectId.isValid(siteId as string)) {
            return throwError("site.Invalid_site_id", StatusCodes.BAD_REQUEST);
        }

        const user = await User.findOne({
            _id: siteId,
            companyId,
            userType: UserType.SITES,
            isActive: 1
        });

        if (!user) {
            return throwError("site.Site_not_found", StatusCodes.NOT_FOUND);
        }

        if (user.isDeleted === 1) {
            return throwError("site.Site_already_deleted", StatusCodes.BAD_REQUEST);
        }

        user.isDeleted = 1;
        await user.save();

        return prepareSuccessResponse(StatusCodes.OK, req, res, "site.Site_deleted");
    } catch (error: any) {
        return prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
    }
}

export default {
    createSite,
    getAllSites,
    updateSite,
    deleteSite
}