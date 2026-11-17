import { StatusCodes } from "http-status-codes";
import { throwError } from "../handler/errorHandler";
import { VerifyOtpFunctionPayload } from "../interface/common";
import redisClient from "./redisHelper";
import { tokenVerificationType } from "../enum";
import { ENV } from "../config/envConfig";
import { User } from "../../models/userModel";
import { checkLoginUserType } from "./authHelper";
import { sendEmailOtp } from "../../email";
import { Company } from "../../models/companyModel";
import smsController from "../../sms/smsController";
import { checkValidPhoneNumber } from "./commonHelper";
let env = ENV.NODE_ENV ?? "";

export function generateRandomOTP(length: number = 4) {
    return Math.floor(1000 + Math.random() * 9000);
}

export function sendOtp(mobile: string): string {
    if (!["production"].includes(env)) {
        return "1111";
    }
    let digits = "0123456789";
    let OTP = "";
    let len = digits.length;
    for (let i = 0; i < 4; i++) {
        OTP += digits[Math.floor(Math.random() * len)];
    }
    return OTP;
}

export async function generateOtpToken(
    data: string,
    type: number,
    verifyType: number,
    userId?: string
): Promise<string | null> {
    const otp = sendOtp(data);
    // Construct query based on whether userId exists
    const query: any = { isDeleted: 0 };
    if (userId) {
        query._id = userId;
    } else {
        query.email = data;
    }
    if (type == 1 && ["production"].includes(env)) {
        await smsController.sendSMS(data, otp);
    }
    if (type == 2) {
        const user: any = await User.findOne(query).populate({
            path: "companyId",
            select: "email",
        });
        const findCmp = await Company.findOne({ company: user?.companyId?._id, isDeleted: 0 });
        await sendEmailOtp(data, user?.name, otp, user?.userType, verifyType, user?.companyId?.email, findCmp?.companyName);
    }

    const token: string = generateUniqueToken();
    if (token) {
        const timestamp = Date.now();
        let dataString = JSON.stringify({
            userId,
            data,
            otp,
            type,
            verifyType,
            timestamp,
            isOldCedsVerified: verifyType === tokenVerificationType.VERIFY_NEW_CREDS ? true : false,
        });
        // let time = 86400 it will 24 hours × 60 minutes × 60 seconds = 86,400 seconds
        // let time = 10 * 60;
        await redisClient.set(token, dataString);
    }
    return token ?? null;
}

export function generateUniqueToken(): string {
    const datePart = Date.now().toString(36); // Convert current timestamp to base 36
    const randomPart = Math.random().toString(36).substring(2, 8); // Random string with 6 characters
    return `${datePart}-${randomPart}`;
}

export async function verifyOtpByType(
    otp: number,
    token: string,
    type: number,
    verifyType: number,
    loginUserType?: number
) {
    try {
        let data;
        // Mobile Otp Verification
        if (type === 1) {
            let { verifyToken, error } = await verifyMobileOtp({ otp, token, verifyType, loginUserType });
            if (error) return throwError(error, 409);
            data = verifyToken;
        }
        if (type === 2) {
            let { verifyToken, error } = await verifyEmailOtp({ otp, token, verifyType, loginUserType });
            if (error) return throwError(error, 409);
            data = verifyToken;
        }
        return { data };
    } catch (error: any) {
        return { error: error.message };
    }
}

async function verifyMobileOtp({
    otp,
    token,
    verifyType,
    loginUserType,
}: VerifyOtpFunctionPayload & { loginUserType?: number }) {
    try {
        const tokenData = await redisClient.get(token);
        if (!tokenData) return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

        const {
            userId,
            data,
            otp: redisOtp,
            type: tokenType,
            verifyType: tokenVerifyType,
            isOldCedsVerified,
            timestamp,
        } = JSON.parse(tokenData);
        if (verifyType !== 3) {
            const user = await User.findOne({ mobile: data, isDeleted: 0 });
            if (!user) {
                return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
            }
            checkLoginUserType(user, loginUserType);
        }

        // Ensure the token type is mobile (1)
        if (tokenType !== 1) return throwError("validation.type_invalid", StatusCodes.UNPROCESSABLE_ENTITY);

        if (verifyType !== tokenVerifyType) return throwError("auth.invalid_verify_type", StatusCodes.UNPROCESSABLE_ENTITY);

        // Check OTP expiry (1 minute)
        const now = Date.now();
        const otpExpiryTime = parseInt(ENV.OTP_EXPIRY_TIME || "60000");
        if (now - timestamp > otpExpiryTime) return throwError("auth.otp_expired", StatusCodes.UNPROCESSABLE_ENTITY);

        if (otp != redisOtp) return throwError("validation.invalid_otp", StatusCodes.BAD_REQUEST);
        let jsonData = {
            userId: userId,
            type: 1,
            data,
            verifyType,
            isEmailVerified: false,
            isMobileVerified: true,
            isOldCedsVerified: false,
        };
        if (tokenVerifyType === tokenVerificationType.VERIFY_OLD_CREDS) jsonData.isOldCedsVerified = true;
        if (tokenVerifyType === tokenVerificationType.VERIFY_NEW_CREDS && isOldCedsVerified !== true) {
            return throwError("validation.creds_not_verified", StatusCodes.BAD_REQUEST);
        }
    if (tokenVerifyType === tokenVerificationType.VERIFY_NEW_CREDS) {
                if (!userId) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
                const user = await User.findOne({ _id: userId, isDeleted: 0 });
                if (!user) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

            const newMobile = String(data || "").trim();
            if (!newMobile || !checkValidPhoneNumber(newMobile)) {
                return throwError("validation.mobile_invalid", StatusCodes.BAD_REQUEST);
            }

            const mobileTaken = await User.findOne({
                mobile: newMobile,
                isDeleted: 0,
                _id: { $ne: user._id },
            }).select("_id");
            if (mobileTaken) return throwError("validation.mobile_already_exist", StatusCodes.UNPROCESSABLE_ENTITY);

            user.mobile = newMobile;
            await user.save();
        }
        let verifyToken = generateUniqueToken();
        let stringifyData = JSON.stringify(jsonData);
        await redisClient.del([token]);
        await redisClient.set(verifyToken, stringifyData);
        return { status: true, verifyToken };
    } catch (error: any) {
        return { status: false, error: error?.message };
    }
}

async function verifyEmailOtp({
    otp,
    token,
    verifyType,
    loginUserType,
}: VerifyOtpFunctionPayload & { loginUserType?: number }) {
    try {
        const tokenData = await redisClient.get(token);
        if (!tokenData) return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
        const {
            userId,
            data,
            otp: redisOtp,
            type: tokenType,
            verifyType: tokenVerifyType,
            isOldCedsVerified,
            timestamp,
        } = JSON.parse(tokenData);
        if (verifyType !== 3) {
            const user = await User.findOne({ email: data, isDeleted: 0 });
            if (!user) {
                return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
            }
            checkLoginUserType(user, loginUserType);
        }

        if (otp != redisOtp) return throwError("validation.invalid_otp", StatusCodes.BAD_REQUEST);

        // Ensure the token type is email (2)
        if (tokenType !== 2) return throwError("validation.type_invalid", StatusCodes.UNPROCESSABLE_ENTITY);

        if (verifyType !== tokenVerifyType) return throwError("auth.invalid_verify_type", StatusCodes.UNPROCESSABLE_ENTITY);

        // Check OTP expiry (1 minute)
        const now = Date.now();
        const otpExpiryTime = parseInt(ENV.OTP_EXPIRY_TIME || "60000");
        if (now - timestamp > otpExpiryTime) return throwError("auth.otp_expired", StatusCodes.UNPROCESSABLE_ENTITY);

        let jsonData = {
            userId: userId,
            type: 2,
            data,
            verifyType,
            isEmailVerified: true,
            isMobileVerified: false,
            isOldCedsVerified: false,
        };
        if (tokenVerifyType === tokenVerificationType.VERIFY_OLD_CREDS) jsonData.isOldCedsVerified = true;
        if (tokenVerifyType === tokenVerificationType.VERIFY_NEW_CREDS && isOldCedsVerified !== true) {
            return throwError("validation.creds_not_verified", StatusCodes.BAD_REQUEST);
        }
if (tokenVerifyType === tokenVerificationType.VERIFY_NEW_CREDS) {
            if (!userId) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
            const user = await User.findOne({ _id: userId, isDeleted: 0 });
            if (!user) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

        const newEmail = String(data || "").trim().toLowerCase();
        if (!newEmail) return throwError("validation.email_required", StatusCodes.BAD_REQUEST);

        const emailTaken = await User.findOne({
            email: newEmail,
            isDeleted: 0,
            _id: { $ne: user._id },
        }).select("_id");
        if (emailTaken) return throwError("validation.email_already_exist", StatusCodes.UNPROCESSABLE_ENTITY);

        user.email = newEmail;
        await user.save();
    }
        let stringifyData = JSON.stringify(jsonData);
        let verifyToken = generateUniqueToken();
        await redisClient.del([token]);
        await redisClient.set(verifyToken, stringifyData);
        return { status: true, verifyToken };
    } catch (error: any) {
        return { status: false, error: error?.message };
    }
}

export async function resendOTP(preToken: string, type: number, loginUserType?: number) {
    const isValidToken: string = await redisClient.get(preToken);
    if (!isValidToken) return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

    const { userId, data, type: tokenType, verifyType } = JSON.parse(isValidToken);
    if (verifyType !== tokenVerificationType.VERIFY_NEW_CREDS) {
        const filter: any = { isDeleted: 0 };
        if (tokenType === 1) filter.mobile = data;
        else filter.email = data;
        const user = await User.findOne(filter);
        if (!user) {
            return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
        }
        checkLoginUserType(user, loginUserType);
    }

    if (tokenType !== type) return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

    const token = await generateOtpToken(data, type, verifyType, userId);
    await redisClient.del(preToken);
    return { token, verifyType };
}
