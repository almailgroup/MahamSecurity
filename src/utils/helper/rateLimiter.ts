import rateLimit from "express-rate-limit";
import RedisStore from "rate-limit-redis";
import Redis from "ioredis";
import requestIp from "request-ip";
import { Request } from "express";
import { StatusCodes } from "http-status-codes";

import redisClient from "./redisHelper";
import { throwError } from "../handler/errorHandler";
import rateLimitConfig from "../rateLimitConfig";
import { tokenVerificationType } from "../enum";
import { User } from "../../models/userModel";

const client: any = new Redis();

const getTypeSuffix = (type: number): string => {
  return type === 1 ? "Mobile" : type === 2 ? "Email" : "";
};

const resolveApiName = async (baseKey: string, req: Request): Promise<string> => {
  const { type, preToken, mobile, email } = req.body;
  const typeSuffix = getTypeSuffix(type);

  if (preToken) {
    const isValidToken = await redisClient.get(preToken);
    if (!isValidToken) {
      throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    const { verifyType, userId } = JSON.parse(isValidToken);

    const verifyTypeSuffix =
      verifyType === tokenVerificationType.FORGOT_PASSWORD
        ? `forgotPassword${typeSuffix}`
        : verifyType === tokenVerificationType.VERIFY_OLD_CREDS
          ? `verifyOld${typeSuffix}`
          : verifyType === tokenVerificationType.VERIFY_NEW_CREDS
            ? `verifyNew${typeSuffix}`
            : "";

    return userId ? `${userId}_${verifyTypeSuffix}` : `anon_${verifyTypeSuffix}`;
  } else if (baseKey === "forgotPassword") {
    const filter: any = { isDeleted: 0 };
    if (type === 1) filter.mobile = mobile;
    else if (type === 2) filter.email = email;

    const user = await User.findOne(filter);
    return user?._id
      ? `${user._id}_forgotPassword${typeSuffix}`
      : `anon_forgotPassword${typeSuffix}`;
  }

  switch (baseKey) {
    case "verifyOldCreds":
      return `verifyOld${typeSuffix}`;
    case "verifyNewCreds":
      return `verifyNew${typeSuffix}`;
    default:
      return baseKey;
  }
};

// Main rate limiter generator
export const createRateLimiter = (baseKey: string) => {
  const config = rateLimitConfig[baseKey] || rateLimitConfig.default;

  return rateLimit({
    windowMs: config.windowMs,
    max: config.limit,
    legacyHeaders: false,
    standardHeaders: true,
    message: (req: Request) => {
      const translated = req.t(config.messageKey) || "Too many requests. Try again later.";
      return { success: false, error: translated };
    },

    keyGenerator: async (req: Request) => {
      const clientIp = requestIp.getClientIp(req) ?? "unknown";
      const userId = (req as any)?.user?._id?.toString();
      const finalApiKey = await resolveApiName(baseKey, req);

      const key = userId
        ? `${userId}_${finalApiKey}_${clientIp}`
        : baseKey === "resendOtp" || baseKey === "forgotPassword"
          ? `${finalApiKey}_${clientIp}`
          : `anon_${finalApiKey}_${clientIp}`;

      (req as any).rateLimitKey = key;
      return key;
    },

    store: new RedisStore({
      prefix: "",
      sendCommand: (command: string, ...args: string[]) =>
        client.send_command(command, ...args),
    }),
  });
};
