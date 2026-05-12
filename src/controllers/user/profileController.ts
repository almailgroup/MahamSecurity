import { Request, Response } from "express";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { User } from "../../models/userModel";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import { checkValidPhoneNumber } from "../../utils/helper/commonHelper";
import { generateOtpToken } from "../../utils/helper/otpHelper";
import { checkAvailable, getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { tokenVerificationType } from "../../utils/enum";
import { ChangeCredentialPayload, UserPayload } from "../../utils/interface/user";
import redisClient, {
    invalidateAllUserTokens,
    safeDecrement,
} from "../../utils/helper/redisHelper";
import { UserType } from "../../utils/enum";
import { Company } from "../../models/companyModel";
import { Guard } from "../../models/guardModel";
import { Salary } from "../../models/salaryModel";
import { getUnreadNotificationCount } from "../../utils/helper/notificationHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";

// Get user profile
async function getProfile(req: Request, res: Response) {
    try {
        const { _id, userType } = req.user;

        // Validate _id exists and is a valid ObjectId
        if (!_id || !mongoose.Types.ObjectId.isValid(_id)) {
            throwError("user.invalid_user_id", StatusCodes.BAD_REQUEST);
        }

        let userData: any = {};

        // Get base user data
        const [user] = await User.aggregate([
            { $match: { _id: new mongoose.Types.ObjectId(_id), isDeleted: 0 } },
            {
                $lookup: {
                    from: User.collection.name,
                    let: { companyId: "$companyId" },
                    pipeline: [
                        {
                            $match: {
                                $expr: {
                                    $and: [
                                        { $eq: ["$_id", "$$companyId"] },
                                        { $eq: ["$isDeleted", 0] },
                                    ],
                                },
                            },
                        },
                        {
                            $project: {
                                allowedRadius: 1,
                            },
                        },
                    ],
                    as: "companyUser",
                },
            },
            {
                $addFields: {
                    companyAllowedRadius: {
                        $ifNull: [{ $arrayElemAt: ["$companyUser.allowedRadius", 0] }, null],
                    },
                },
            },
            {
                $project: {
                    password: 0,
                    isDeleted: 0,
                    updatedAt: 0,
                    __v: 0,
                    companyUser: 0,
                },
            },
        ]);

        if (!user) {
            throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }

        const allowedRadius =
            userType === UserType.GUARD ? user.companyAllowedRadius ?? null : user.allowedRadius ?? null;

        userData = { ...user, allowedRadius };
        delete userData.companyAllowedRadius;

        // Get additional data based on user type
        switch (userType) {
            case UserType.COMPANY:
                const company = await Company.findOne({ company: _id })
                    .select("-isDeleted -__v -updatedAt")
                    .lean();
                if (company) userData.companyDetails = company;
                break;

            case UserType.SUPERVISOR:
                const companyId = await getCompanyId(req);
                const supervisor: any = await User.findOne({ _id: companyId });
                userData.startDate = supervisor.createdAt;

            case UserType.GUARD:
                const guard = await Guard.findOne({ user: _id })
                    .select("-isDeleted -__v -updatedAt")
                    .lean();

                const lastSalary = await Salary.findOne({ guard: _id }, "month year")
                    .sort({ createdAt: -1 })
                    .lean();
                if (lastSalary) userData.lastSalary = lastSalary;
                if (guard) userData.guardDetails = guard;
                const companyUserId = await getCompanyId(req);
                userData.attendanceTimezone = await getCompanyAttendanceTimezone(companyUserId);
                break;
            case UserType.SITES:
                const siteCompanyId = await getCompanyId(req);
                userData.attendanceTimezone = await getCompanyAttendanceTimezone(siteCompanyId);
                break;    
        }

        const unreadNotificationCount = await getUnreadNotificationCount(_id.toString());
        userData.notificationCount = unreadNotificationCount;
        return await prepareSuccessResponse(StatusCodes.OK, req, res, null, userData);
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
        const { emailToken, mobileToken, name, address, coordinates, email, mobile, profileImage } =
            req.body;
        let tokensToDelete: string[] = [];

        // Remove undefined fields
        let updateData = Object.fromEntries(
            Object.entries({
                name,
                address,
                profileImage,
            }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
        );

        // Validate emailToken if provided
        if (emailToken) {
            const tokenData = await redisClient.get(emailToken);
            if (!tokenData) throwError("validation.invalid_email_token", StatusCodes.BAD_REQUEST);

            const {
                data,
                type: tokenType,
                verifyType: tokenVerifyType,
                isEmailVerified,
            } = JSON.parse(tokenData);

            // token verification
            if (tokenVerifyType !== 3 || tokenType !== 2 || !isEmailVerified || data !== email) {
                throwError("validation.invalid_email_token", StatusCodes.BAD_REQUEST);
            }
            updateData.email = data;
            tokensToDelete.push(emailToken);
        }

        // Validate mobileToken if provided
        if (mobileToken) {
            const tokenData = await redisClient.get(mobileToken);
            if (!tokenData) throwError("validation.invalid_mobile_token", StatusCodes.BAD_REQUEST);
            const {
                data,
                type: tokenType,
                verifyType: tokenVerifyType,
                isMobileVerified,
            } = JSON.parse(tokenData);
            if (tokenVerifyType !== 3 || tokenType !== 1 || !isMobileVerified || data !== mobile) {
                throwError("validation.invalid_mobile_token", StatusCodes.BAD_REQUEST);
            }

            updateData.mobile = data;
            tokensToDelete.push(mobileToken);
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
        if (tokensToDelete.length > 0) await redisClient.del(...tokensToDelete);

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "user.profile_updated");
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
            if (!phoneCheck) throwError("validation.mobile_invalid", StatusCodes.UNPROCESSABLE_ENTITY);

            token = await generateOtpToken(
                user.mobile,
                type,
                tokenVerificationType.VERIFY_OLD_CREDS,
                req.user._id.toString()
            );
            messageKey = "auth.mobile_otp_send";
            return await prepareSuccessResponse(StatusCodes.OK, req, res, messageKey, {
                token,
                verifyType: tokenVerificationType.VERIFY_OLD_CREDS,
            });
        } else if (type === 2) {
            token = await generateOtpToken(
                user.email,
                type,
                tokenVerificationType.VERIFY_OLD_CREDS,
                req.user._id.toString()
            );
            messageKey = "auth.email_otp_send";
            return await prepareSuccessResponse(StatusCodes.OK, req, res, messageKey, {
                token,
                verifyType: tokenVerificationType.VERIFY_OLD_CREDS,
            });
        }
    } catch (error: any) {
        const redisKey = (req as any)?.rateLimitKey;
        if (redisKey) await safeDecrement(redisKey);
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
        if (!tokenData) return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

        const {
            type: tokenType,
            isEmailVerified,
            isMobileVerified,
            isOldCedsVerified,
            verifyType,
        } = JSON.parse(tokenData);

        // Token validation checks
        validateTokenData(tokenType, type, verifyType, isOldCedsVerified, {
            isEmailVerified,
            isMobileVerified,
        });

        if (type === 1) {
            const { status: mobileExist } = await checkAvailable(mobile, 1);
            if (mobileExist)
                throwError("validation.mobile_already_exist", StatusCodes.UNPROCESSABLE_ENTITY);

            newToken = await generateOtpToken(
                mobile,
                type,
                tokenVerificationType.VERIFY_NEW_CREDS,
                req.user._id.toString()
            );
            await redisClient.del([token]);
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.mobile_otp_send", {
                token: newToken,
                verifyType: tokenVerificationType.VERIFY_NEW_CREDS,
            });
        } else if (type === 2) {
            const { status: emailExist } = await checkAvailable(email, 2);
            if (emailExist)
                throwError("validation.email_already_exist", StatusCodes.UNPROCESSABLE_ENTITY);

            newToken = await generateOtpToken(
                email,
                type,
                tokenVerificationType.VERIFY_NEW_CREDS,
                req.user._id.toString()
            );
            await redisClient.del([token]);
            return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.email_otp_send", {
                token: newToken,
                verifyType: tokenVerificationType.VERIFY_NEW_CREDS,
            });
        }
    } catch (error: any) {
        const redisKey = (req as any)?.rateLimitKey;
        if (redisKey) await safeDecrement(redisKey);
        return await prepareErrorResponse(
            req,
            res,
            error?.message || "error.internal_server_error",
            error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
        );
    }
}

// Delete Account
async function deleteAccount(req: Request, res: Response) {
    try {
        const { _id: userId } = req.user as UserPayload;
        const user = await User.findOne({ _id: userId, isActive: 1, isDeleted: 0 });

        if (!user) {
            return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }

        switch (user.userType) {
            case UserType.COMPANY:
                const relatedUsers = await User.find({
                    $or: [{ _id: user._id }, { companyId: user._id }],
                    isDeleted: 0,
                }).select("_id");

                // Deactivate all related users
                await User.updateMany(
                    {
                        _id: { $in: relatedUsers.map((u) => u._id) },
                    },
                    {
                        $set: {
                            isActive: 2,
                            // isDeleted : 1
                        },
                    }
                );

                // Invalidate tokens and emit force logout for all
                await Promise.all(
                    relatedUsers.map(async (u) => {
                        await emitForceLogout(u._id.toString(), "Your company account has been deleted");
                        await invalidateAllUserTokens(u._id.toString());
                    })
                );
                break;

            case UserType.SITES:
            case UserType.GUARD:
            case UserType.SUPERVISOR:
                // Deactivate single site/guard user
                user.isActive = 2;
                // user.isDeleted = 1;
                await user.save();

                await emitForceLogout(user._id.toString(), "Your account has been deleted");
                await invalidateAllUserTokens(user._id.toString());
                break;
        }

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "user.account_deleted");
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

    if (!isOldVerified) throwError("validation.creds_not_verified", StatusCodes.UNPROCESSABLE_ENTITY);

    if (tokenType !== requestType) throwError("auth.invalid_type", StatusCodes.UNPROCESSABLE_ENTITY);

    if (tokenType === 1 && !flags.isMobileVerified)
        throwError("auth.mobile_not_verified", StatusCodes.BAD_REQUEST);

    if (tokenType === 2 && !flags.isEmailVerified)
        throwError("auth.email_not_verified", StatusCodes.BAD_REQUEST);
}

export default {
    getProfile,
    updatePersonalDetails,
    sendOtpToOldCredential,
    changeCredential,
    deleteAccount,
};
