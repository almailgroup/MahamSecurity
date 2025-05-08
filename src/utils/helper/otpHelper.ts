import { StatusCodes } from "http-status-codes";
import { throwError } from "../handler/errorHandler";
import { VerifyOtpFunctionPayload } from "../interface/common";
import redisClient from "./redisHelper";

export function generateRandomOTP(length: number = 4) {
    return Math.floor(1000 + Math.random() * 9000);
}

export function sendOtp(mobile: string): string {
    // Apply Otp logic
    return "1111";
}

export async function generateOtpToken(
    data: string,
    type?: number,
    serviceType?: number,
    verifyType?: number
): Promise<string | null> {
    const otp = sendOtp(data);

    // if (type == 1 && serviceType !== 3) {
    //   await smsController.sendSMS(data, otp);
    // }

    if (type == 2) {
        // await sendMailOtp(data, otp, serviceType)
    }

    const token: string = generateUniqueToken(serviceType);
    if (token) {
        let dataString = JSON.stringify({
            data,
            otp,
            type,
            serviceType,
            verifyType,
        });
        // let time = 86400 it will 24 hours × 60 minutes × 60 seconds = 86,400 seconds
        let time = 10 * 60;
        await redisClient.set(token, dataString, "EX", time as number);
    }
    return token ?? null;
}

export function generateUniqueToken(serviceType?: number): string {
    const datePart = Date.now().toString(36); // Convert current timestamp to base 36
    const randomPart = Math.random().toString(36).substring(2, 8); // Random string with 6 characters
    return serviceType
        ? `${datePart}-${randomPart}-${serviceType}`
        : `${datePart}-${randomPart}`;
}

export async function verifyOtpByType(
    otp: number,
    token: string,
    type: number,
    serviceType?: number
) {
    try {
        let data;
        if (serviceType == 2) {
            const tokenData = await redisClient.get(token);
            if (!tokenData) {
                return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
            }
            const { data, otp: redisOtp, type: tokenType } = JSON.parse(tokenData);
            if (tokenType !== type) {
                return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
            }
            const tokenServiceType = Number(token.split("-")[2]);
            if (tokenServiceType !== 2) {
                return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
            }
            if (tokenType == 1) {
                // await smsController.verifySMSOtp(data, String(otp));
                if (otp != redisOtp)
                    return throwError("invalid_otp", StatusCodes.BAD_REQUEST);
            } else {
                if (otp != redisOtp)
                    return throwError("invalid_otp", StatusCodes.BAD_REQUEST);
            }
            let stringifyData = JSON.stringify({ data, type, serviceType });
            let newToken = generateUniqueToken();
            await redisClient.del([token]);
            await redisClient.set(newToken, stringifyData);
            return { data: newToken };
        }

        // Mobile Otp Verification
        if (type === 1) {
            let { verifyToken, error } = await verifyMobileOtp(
                { otp, token },
                false,
                serviceType
            );
            if (error) return throwError(error, 409);
            data = verifyToken;
        }
        if (type === 2) {
            let { verifyToken, error } = await verifyEmailOtp(
                { otp, token },
                false,
                serviceType
            );
            if (error) return throwError(error, 409);
            data = verifyToken;
        }
        return { data };
    } catch (error: any) {
        return { error: error.message };
    }
}

async function verifyMobileOtp(
    { otp, token }: VerifyOtpFunctionPayload,
    isDoctor: boolean,
    serviceType?: number
) {
    try {
        const tokenData = await redisClient.get(token);
        if (!tokenData)
            return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

        const { data, otp: redisOtp, type: tokenType } = JSON.parse(tokenData);
        if (tokenType !== 1)
            return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

        const tokenServiceType = Number(token.split("-")[2]);
        if (tokenServiceType !== 1)
            return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

        if (otp != redisOtp)
            return throwError("invalid_otp", StatusCodes.BAD_REQUEST);
        // await smsController.verifySMSOtp(data, String(otp));
        let verifyToken = generateUniqueToken();
        let stringifyData = JSON.stringify({
            mobile: data,
            isEmailVerified: false,
            isMobileVerified: true,
            serviceType,
        });
        await redisClient.del([token]);
        await redisClient.set(verifyToken, stringifyData);
        return { status: true, verifyToken };
    } catch (error: any) {
        return { status: false, error: error?.message };
    }
}

async function verifyEmailOtp(
    { otp, token }: VerifyOtpFunctionPayload,
    isDoctor: boolean,
    serviceType: number
) {
    try {
        const tokenData = await redisClient.get(token);
        if (!tokenData)
            return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
        const { data, otp: redisOtp, type: tokenType } = JSON.parse(tokenData);

        if (tokenType !== 2)
            return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

        if (otp != redisOtp)
            return throwError("invalid_otp", StatusCodes.BAD_REQUEST);
        const tokenServiceType = Number(token.split("-")[2]);

        if (tokenServiceType !== 1)
            return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
        let stringifyData = JSON.stringify({
            email: data,
            isEmailVerified: true,
            isMobileVerified: false,
            serviceType,
        });
        let verifyToken = generateUniqueToken();
        await redisClient.del([token]);
        await redisClient.set(verifyToken, stringifyData);
        return { status: true, verifyToken };
    } catch (error: any) {
        return { status: false, error: error?.message };
    }
}

export async function resendOTP(
    preToken: string,
    type: number,
    serviceType: number
): Promise<string> {
    const isValidToken: string = await redisClient.get(preToken);
    if (!isValidToken)
        return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

    const { data, type: tokenType, verifyType } = JSON.parse(isValidToken);
    if (tokenType !== type)
        return throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

    const token = await generateOtpToken(data, type, serviceType, verifyType);
    await redisClient.del(preToken);
    return token;
}
