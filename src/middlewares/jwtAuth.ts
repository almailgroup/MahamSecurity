import { NextFunction, Request, Response } from "express";
import { checkTokenInRedis } from "../utils/helper/redisHelper";
import { UserType } from "../utils/enum";
import { User } from "../models/userModel";
import { ENV } from "../utils/config/envConfig";
import { sign, verify } from "jsonwebtoken";
import { throwError } from "../utils/handler/errorHandler";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { checkCompanyPackage, PACKAGE_CHECK_USER_TYPES } from "./checkCompanyPackage";
import { StatusCodes } from "http-status-codes";
import { deleteAndUnsubscribeNotifcation } from "../utils/helper/notificationHelper";

const JwtAuth = (allowedRoles: UserType[] = []) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const token = getAccessToken(req);
            const lang: any = req.headers.lang;

            const user = await verifyUserFromToken(token);

            // Check role permission
            if (allowedRoles.length > 0 && !allowedRoles.includes(user.userType)) {
                const allowed = allowedRoles.map((role) => UserType[role]).join(", ");
                const currentRole = UserType[user.userType];
                return throwError(
                    `Access denied. Required roles: [${allowed}], but your role is: ${currentRole}`,
                    StatusCodes.NOT_ACCEPTABLE
                );
            }

            if (lang && req.i18n) {
                await req.i18n.changeLanguage(String(lang));
                (req as any).language = String(lang).split("-")[0].toLowerCase();
            }
            // Attach user to request
            req.user = user;

            next();
        } catch (error: any) {
            return await prepareErrorResponse(
                req,
                res,
                error?.message || "error.internal_server_error",
                error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
            );
        }
    };
};

export const verifyUserFromToken = async (token: string) => {
    if (!token) return throwError("auth.access_token_missing1", StatusCodes.UNAUTHORIZED);

    let decodedToken: any;
    try {
        decodedToken = verifyJwtToken(token);
    } catch (err: any) {
        return throwError("auth.invalid_token", StatusCodes.UNAUTHORIZED);
    }

    const userId = decodedToken.id;
    if (!userId) return throwError("auth.invalid_token_payload", StatusCodes.UNAUTHORIZED);

    // Check token exists in Redis
    const deviceId = decodedToken?.deviceId;
    const tokenExists = await checkTokenInRedis(token, userId);
    if (!tokenExists) {
        // Token not found in Redis — remove push token using deviceId
        if (deviceId) await deleteAndUnsubscribeNotifcation(userId, deviceId);
        return throwError("auth.token_expired_or_invalidated", StatusCodes.UNAUTHORIZED);
    }

    // Fetch user
    const user = await User.findOne({ _id: userId }).select(
        "_id name mobile email userType isActive companyId google2faStatus roleId"
    );
    if (!user) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
    if (user.isActive !== 1) return throwError("user.inactive_account", StatusCodes.UNAUTHORIZED);

    // Check package if user type requires it
    if (PACKAGE_CHECK_USER_TYPES.includes(user.userType)) await checkCompanyPackage(user);

    return user;
};

export function getAccessToken(req: Request): string {
    const authHeader = req.get("Authorization");
    if (!authHeader) throwError("auth.token_not_found", StatusCodes.UNAUTHORIZED);
    const token = authHeader.split(" ")[1];
    return token;
}

export function generateJwtAccessToken(payload: any, isAdmin?: boolean) {
    const options: any = { expiresIn: ENV.JWT_ACCESS_TIME };
    const token = sign(payload, ENV.JWT_ACCESS_SECRET, options);
    return token;
}

export function generateJwtRefreshToken(payload: any, isAdmin?: boolean) {
    const options: any = { expiresIn: ENV.JWT_REFRESH_TIME };
    const token = sign(payload, ENV.JWT_REFRESH_SECRET, options);
    return token;
}

export function verifyJwtToken(token: string): { id: string } {
    try {
        const decoded = verify(token, ENV.JWT_ACCESS_SECRET) as { id: string };
        if (!decoded || !decoded.id)
            return throwError("auth.token_expired", StatusCodes.UNPROCESSABLE_ENTITY);
        return decoded;
    } catch (error: any) {
        return throwError(error.message, error?.statusCode);
    }
}

export default JwtAuth;
