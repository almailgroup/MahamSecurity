import { NextFunction, Request, Response } from "express";
import { throwError } from "../utils/common";
import { AppString } from "../utils/common/AppString";
import redisClient from "../utils/redisHelper";
import { UserType } from "../utils/enum";
import { User } from "../models/userModel";
import { verifyJwtToken } from "../utils/commonUtils";

const JwtAuth = (allowedRoles: UserType[] = []) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const token = getAccessToken(req);
    if (!token) return throwError("Access token missing", 401);

    let decodedToken: any;
    try {
      decodedToken = verifyJwtToken(token);
    } catch (err: any) {
      return throwError("Invalid token", 401);
    }

    const userId = decodedToken.id;
    if (!userId) return throwError("Invalid token payload", 401);

    // Check token exists in Redis
    const redisData = await redisClient.lrange(String(userId), 0, -1);
    const tokenExists = redisData.some((entry) => {
      try {
        const parsed = JSON.parse(entry);
        return parsed.accessToken === token;
      } catch {
        return false;
      }
    });

    if (!tokenExists) return throwError("Token expired or invalidated", 401);

    // Fetch user
    const user = await User.findOne({ _id: userId, isDeleted: 0 }).select(
      "_id firstName lastName email userType isActive"
    );
    if (!user) return throwError(AppString.not_found("User"), 404);
    if (user.isActive !== 1) return throwError("Your account is inactive", 403);

    // Check role permission
    if (allowedRoles.length > 0 && !allowedRoles.includes(user.userType)) {
      const allowed = allowedRoles.map((role) => UserType[role]).join(", ");
      const currentRole = UserType[user.userType];
      return throwError(
        `Access denied. Required roles: [${allowed}], but your role is: ${currentRole}`,
        403
      );
    }

    // Attach user to request
    req.user = user;
    next();
  };
};

export async function checkAdminTokenInRedis(
  token: string,
  tokenKey: string
): Promise<boolean> {
  const storedTokens = await redisClient.lrange(tokenKey, 0, -1);
  let permission = false;
  if (storedTokens?.length !== 0) {
    storedTokens.forEach((tokenData: string) => {
      const parsedTokenData = JSON.parse(tokenData);
      if (parsedTokenData.accessToken.toString() === token.toString()) {
        permission = true;
      }
    });
  }
  return permission;
}

export async function checkToeknInRedis(
  token: string,
  tokenKey: string
): Promise<boolean> {
  const storedTokens = await redisClient.get(tokenKey);
  if (!storedTokens) return false;
  const parsedTokenData = JSON.parse(storedTokens);
  if (parsedTokenData.accessToken.toString() === token.toString()) {
    return true;
  }
  return false;
}

export function getAccessToken(req: Request): string {
  const authHeader = req.get("Authorization");
  if (!authHeader) throwError(AppString.token_not_found, 401);
  const token = authHeader.split(" ")[1];
  return token;
}

export default JwtAuth;
