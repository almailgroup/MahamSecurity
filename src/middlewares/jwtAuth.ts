import { NextFunction, Request, Response } from "express";
import { AppString } from "../utils/common/AppString";
import { checkTokenInRedis } from "../utils/helper/redisHelper";
import { UserType } from "../utils/enum";
import { User } from "../models/userModel";
import { ENV } from "../utils/config/envConfig";
import { sign, verify } from "jsonwebtoken";
import { throwError } from "../utils/handler/errorHandler";
import { prepareErrorResponse } from "../utils/handler/responseHandler";
import { checkCompanyPackage, PACKAGE_CHECK_USER_TYPES } from "./checkCompanyPackage";
import { StatusCodes } from "http-status-codes";

const JwtAuth = (allowedRoles: UserType[] = []) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const token = getAccessToken(req);
            if (!token) return throwError("Access token missing", StatusCodes.UNAUTHORIZED);

            let decodedToken: any;
            try {
                decodedToken = verifyJwtToken(token);
            } catch (err: any) {
                return throwError("Invalid token", StatusCodes.UNAUTHORIZED);
            }

            const userId = decodedToken.id;
            if (!userId) return throwError("Invalid token payload", StatusCodes.UNAUTHORIZED);

            // Check token exists in Redis
            const tokenExists = await checkTokenInRedis(token, userId);
            if (!tokenExists) return throwError("Token expired or invalidated", StatusCodes.UNAUTHORIZED);

            // Fetch user
            const user = await User.findOne({ _id: userId, isDeleted: 0, isActive: 1 }).select(
                "_id name mobile email userType isActive"
            );
            if (!user) return throwError(AppString.not_found("User"), StatusCodes.NOT_FOUND);
            if (user.isActive !== 1)
                return throwError("Your account is inactive", StatusCodes.FORBIDDEN);

            // Check role permission
            if (allowedRoles.length > 0 && !allowedRoles.includes(user.userType)) {
                const allowed = allowedRoles.map((role) => UserType[role]).join(", ");
                const currentRole = UserType[user.userType];
                return throwError(
                    `Access denied. Required roles: [${allowed}], but your role is: ${currentRole}`,
                    StatusCodes.NOT_ACCEPTABLE
                );
            }

            const lang: any = req.headers.lang;
            if (lang) req.i18n.changeLanguage(lang);

            // Attach user to request
            req.user = user;

            // Check package if user type requires it
            if (PACKAGE_CHECK_USER_TYPES.includes(user.userType))
                await checkCompanyPackage(req, user.userType);

            next();
        } catch (error: any) {
            return await prepareErrorResponse(
                req,
                res,
                error?.message,
                error?.statusCode
            );
        }
    };
};

export function getAccessToken(req: Request): string {
    const authHeader = req.get("Authorization");
    if (!authHeader) throwError(AppString.token_not_found, StatusCodes.UNAUTHORIZED);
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
            return throwError(AppString.token_expired, StatusCodes.UNPROCESSABLE_ENTITY);
        return decoded;
    } catch (error: any) {
        return throwError(error.message, error?.statusCode);
    }
}

export default JwtAuth;
