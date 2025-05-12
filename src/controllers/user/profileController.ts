import { Request, Response } from "express";
import {
    prepareErrorResponse,
    prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { User } from "../../models/userModel";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { generateOtpToken } from "../../utils/helper/otpHelper";
import { checkAvailable } from "../../utils/helper/userHelper";

// Get user profile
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

// Update user profile
async function updatePersonalDetails(req: Request, res: Response) {
    try {
        const user = req.user;
        const {
            firstName,
            lastName,
            language,
            address,
            coordinates,
            email,
            mobile,
        } = req.body;

        // Remove undefined fields
        let updateData = Object.fromEntries(
            Object.entries({
                firstName,
                lastName,
                language,
                address,
                email,
                mobile,
            }).filter(([_, value]) => value !== undefined)
        );

        if (Array.isArray(coordinates) && coordinates.length === 2) {
            updateData.location = {
                type: "Point",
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
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Send otp to user old credential
async function sendOtpToOldCredential(req: Request, res: Response) {
    try {
        const user = req.user;
        const { type } = req.body as { type: number };

        let token: string;
        let messageKey: string;

        if (type === 1) {
            const phoneCheck = checkValidPhoneNumber(user.mobile);
            if (!phoneCheck)
                throwError(
                    "validation.mobile_invalid",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );

            token = await generateOtpToken(user.mobile, type);
            messageKey = "auth.mobile_otp_send";
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                messageKey,
                { token },
            );
        } else if (type === 2){
            token = await generateOtpToken(user.email, type);
            messageKey = "auth.email_otp_send";
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                messageKey,
                { token },
            );
        }
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Change user old credential
async function changeCredential(req: Request, res: Response) {
    try {
        const { type, email, mobile } = <{ type: number; email?: string; mobile?: string }>req.body;

        let token: string;

        if (type === 1) {
            const phoneCheck = checkValidPhoneNumber(mobile);
            if (!phoneCheck)
                throwError(
                    "validation.mobile_invalid",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );

            const { status: mobileExist } = await checkAvailable(mobile, 1);
            if (mobileExist)
                throwError(
                    "validation.mobile_already_exist",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );

            token = await generateOtpToken(mobile, type);
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "auth.mobile_otp_send",
                { token },
            );
        } else if (type === 2) {
            const { status: emailExist } = await checkAvailable(email, 2);
            if (emailExist)
                throwError(
                    "validation.email_already_exist",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );

            token = await generateOtpToken(email, type);
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "auth.email_otp_send",
                { token },
            );
        }
    } catch (error: any) {
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

export default {
    getProfile,
    updatePersonalDetails,
    sendOtpToOldCredential,
    changeCredential,
};
