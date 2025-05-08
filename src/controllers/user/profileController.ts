import { Request, Response } from "express";
import {
    prepareErrorResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { User } from "../../models/userModel";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { isEmpty } from "lodash";
import mongoose from "mongoose";

async function getProfile(req: Request, res: Response) {
    try {
        const { _id } = req.user;

        // Validate _id exists and is a valid ObjectId
        if (!_id || !mongoose.Types.ObjectId.isValid(_id)) {
            throwError("user.invalid_user_id", StatusCodes.BAD_REQUEST);
        }

        const [user] = await User.aggregate([
            { $match: { _id: new mongoose.Types.ObjectId(_id), isDeleted: 0 } },
            {
                $project: {
                    password: 0,
                    isDeleted: 0,
                    updatedAt: 0,
                    __v: 0,
                },
            },
        ]);

        if (!user) {
            throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, null, user);
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}


async function updatePersonalDetails(req: Request, res: Response) {
    try {
        const user = req.user;
        const { firstName, lastName, language, address, coordinates, email, mobile } = req.body;

        // Remove undefined fields
        let updateData = Object.fromEntries(
            Object.entries({ firstName, lastName, language, address, email, mobile })
                .filter(([_, value]) => value !== undefined)
        );

        if (Array.isArray(coordinates) && coordinates.length === 2) {
            updateData.location = {
                type: 'Point',
                coordinates: coordinates,
            };
        }

        const updatedUser = await User.findByIdAndUpdate(
            user._id,
            { $set: updateData },
            {
                new: true,
                projection: {
                    password: 0,
                    isDeleted: 0,
                    updatedAt: 0,
                    __v: 0,
                },
            }
        );

        if (!updatedUser) {
            throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "user.profile_updated",
            updatedUser
        );
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message,
            error?.statusCode
        );
    }
}

export default {
    getProfile,
    updatePersonalDetails
};
