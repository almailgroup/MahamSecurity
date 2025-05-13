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
import { tokenVerificationType } from "../../utils/enum";
import { ChangeCredentialPayload } from "../../utils/interface/user";
import redisClient from "../../utils/helper/redisHelper";
import { bcryptPassword } from "../../utils/helper/passwordHelper";

async function createUser(req: Request, res: Response) {
    try {
        const userData = req.body;

        // Check if email or mobile already exists
        const existingUser = await User.findOne({
            $or: [{ email: userData.email }, { mobile: userData.mobile }],
        });

        if (existingUser) {
            throwError(
                "validation.user_already_exists",
                StatusCodes.UNPROCESSABLE_ENTITY
            );
        }

        const hashedPassword = bcryptPassword(userData.password);

        const newUser = new User({ ...userData, password: hashedPassword });
        await newUser.save();

        return await prepareSuccessResponse(
            StatusCodes.CREATED,
            req,
            res,
            "user.created_successfully",
            newUser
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
            emailToken, mobileToken, name, address, coordinates, email, mobile, profileImage,
        } = req.body;
        let tokensToDelete: string[] = [];

        // Remove undefined fields
        let updateData = Object.fromEntries(
            Object.entries({
                name, address, profileImage,
            }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
        );

        // Validate emailToken if provided
        if (emailToken) {
            const tokenData = await redisClient.get(emailToken);
            if (!tokenData) throwError("validation.invalid_email_token", StatusCodes.BAD_REQUEST);

            const { data, type: tokenType, verifyType: tokenVerifyType, isEmailVerified } = JSON.parse(tokenData);

            // token verification
            if (tokenVerifyType !== 3 || tokenType !== 2 || !isEmailVerified || data !== email) {
                throwError("validation.invalid_email_token", StatusCodes.BAD_REQUEST);
            }
            updateData.email = data;
            tokensToDelete.push(emailToken)
        }

        // Validate mobileToken if provided
        if (mobileToken) {
            const tokenData = await redisClient.get(mobileToken);
            if (!tokenData) throwError("validation.invalid_mobile_token", StatusCodes.BAD_REQUEST);
            const { data, type: tokenType, verifyType: tokenVerifyType, isMobileVerified } = JSON.parse(tokenData);
            if (tokenVerifyType !== 3 || tokenType !== 1 || !isMobileVerified || data !== mobile) {
                throwError("validation.invalid_mobile_token", StatusCodes.BAD_REQUEST);
            }

            updateData.mobile = data;
            tokensToDelete.push(mobileToken)
        }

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
        // Remove token from redis
        await redisClient.del(...tokensToDelete);

        return await prepareSuccessResponse(
            StatusCodes.OK,
            req,
            res,
            "user.profile_updated"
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

            token = await generateOtpToken(
                user.mobile,
                type,
                tokenVerificationType.VERIFY_OLD_CREDS
            );
            messageKey = "auth.mobile_otp_send";
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                messageKey,
                { token, verifyType: tokenVerificationType.VERIFY_OLD_CREDS }
            );
        } else if (type === 2) {
            token = await generateOtpToken(
                user.email,
                type,
                tokenVerificationType.VERIFY_OLD_CREDS
            );
            messageKey = "auth.email_otp_send";
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                messageKey,
                { token, verifyType: tokenVerificationType.VERIFY_OLD_CREDS }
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
        const { type, email, mobile, token } = <ChangeCredentialPayload>req.body;

        let newToken: string;
        const tokenData = await redisClient.get(token);
        if (!tokenData)
            return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

        const { type: tokenType, isEmailVerified, isMobileVerified, isOldCedsVerified, verifyType } = JSON.parse(tokenData);

        // Token validation checks
        validateTokenData(tokenType, type, verifyType, isOldCedsVerified, {
            isEmailVerified,
            isMobileVerified,
        });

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

            newToken = await generateOtpToken(
                mobile,
                type,
                tokenVerificationType.VERIFY_NEW_CREDS
            );
            await redisClient.del([token]);
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "auth.mobile_otp_send",
                { token: newToken, verifyType: tokenVerificationType.VERIFY_NEW_CREDS }
            );
        } else if (type === 2) {
            const { status: emailExist } = await checkAvailable(email, 2);
            if (emailExist)
                throwError(
                    "validation.email_already_exist",
                    StatusCodes.UNPROCESSABLE_ENTITY
                );

            newToken = await generateOtpToken(
                email,
                type,
                tokenVerificationType.VERIFY_NEW_CREDS
            );
            await redisClient.del([token]);
            return await prepareSuccessResponse(
                StatusCodes.OK,
                req,
                res,
                "auth.email_otp_send",
                { token: newToken, verifyType: tokenVerificationType.VERIFY_NEW_CREDS }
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

function validateTokenData(
    tokenType: number,
    requestType: number,
    verifyType: number,
    isOldVerified: boolean,
    flags: { isEmailVerified: boolean; isMobileVerified: boolean }
) {
    if (verifyType !== tokenVerificationType.VERIFY_OLD_CREDS)
        throwError("auth.invalid_token", StatusCodes.UNPROCESSABLE_ENTITY);

    if (!isOldVerified)
        throwError("validation.creds_not_verified", StatusCodes.UNPROCESSABLE_ENTITY);

    if (tokenType !== requestType)
        throwError("auth.invalid_type", StatusCodes.UNPROCESSABLE_ENTITY);

    if (tokenType === 1 && !flags.isMobileVerified)
        throwError("auth.mobile_not_verified", StatusCodes.BAD_REQUEST);

    if (tokenType === 2 && !flags.isEmailVerified)
        throwError("auth.email_not_verified", StatusCodes.BAD_REQUEST);
}

export default {
    createUser,
    getProfile,
    updatePersonalDetails,
    sendOtpToOldCredential,
    changeCredential,
};
