import { Request, Response } from "express";
import { compare } from "bcrypt";
import { verify } from "jsonwebtoken";
import { isEmpty } from "lodash";
import { StatusCodes } from "http-status-codes";
import mongoose from "mongoose";
import DeviceDetector from "node-device-detector";
import Os from "os";
import QRCode from "qrcode";
import speakeasy from "speakeasy";
import * as twofactor from "node-2fa";
import { User } from "../../models/userModel";
import { PushToken } from "../../models/pushTokenModel";
import { Role } from "../../models/roleModel";
import { Scheduling } from "../../models/schedulingModel";
import redisClient, {
  invalidateAllUserTokens,
  safeDecrement,
} from "../../utils/helper/redisHelper";
import {
  ChangePasswordBodyPayload,
  ForgotPasswordBodyPayload,
  google2faCheckPayload,
  ResendOtpBodyPayload,
  SignInBodyPayload,
  VerifyOtpBodyPayload,
} from "../../utils/interface/user";
import {
  generateJwtAccessToken,
  generateJwtRefreshToken,
  getAccessToken,
} from "../../middlewares/jwtAuth";
import {
  createAndSubscribeNotification,
  deleteAndUnsubscribeNotifcation,
} from "../../utils/helper/notificationHelper";
import { generateOtpToken, resendOTP, verifyOtpByType } from "../../utils/helper/otpHelper";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import {
  createUserActivity,
  findUser,
  getCompanyAttendanceTimezone,
  getAccountCompany,
  getUserTypeInfo,
  validatePasswordResetAuthorization,
  getPasswordResetPermissionMap,
  isChangingOwnPassword,
} from "../../utils/helper/userHelper";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { ENV } from "../../utils/config/envConfig";
import { tokenVerificationType, UserType } from "../../utils/enum";
import { checkCompanyPackageWithoutAuth } from "../../middlewares/checkCompanyPackage";
import { checkLoginUserType } from "../../utils/helper/authHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
import { isPermission } from "../../middlewares/userPermission";
import { createTwoFactorGuard } from "../../utils/helper/twoFactorGuard";

// Records the time of a finished sign-in (password, or password plus authenticator code).
// The Admin portal's All accounts page shows it. A failure here never blocks the sign-in.
async function recordLastLogin(userId: unknown): Promise<void> {
  try {
    await User.updateOne({ _id: userId }, { $set: { lastLogin: new Date() } });
  } catch (error) {
    console.error("Could not record the last sign-in time:", (error as Error)?.message);
  }
}

// Password first, then the authenticator code: see utils/helper/twoFactorGuard.ts
const twoFactorGuard = createTwoFactorGuard(redisClient);

const detector = new DeviceDetector({
  clientIndexes: true,
  deviceIndexes: true,
  deviceAliasCode: false,
});

// Auth Ping
async function ping(req: Request, res: Response) {
  console.log("Ping request received at:", new Date().toISOString());
  return await prepareSuccessResponse(
    StatusCodes.OK,
    req,
    res
  );
}

// Login User
async function loginUser(req: Request, res: Response) {
  try {
    const { type, email, mobile, password, pushToken, deviceId, loginUserType } = <
      SignInBodyPayload
      >req.body;

    const filter: any = { isDeleted: 0 };
    if (type === 1) filter.mobile = mobile;
    else if (type === 2) filter.email = email;
    // Get user's IP and browser details
    const ipAdd = req.ip.split(":").pop();
    const userAgent = req.get("User-Agent") || "";
    const result = detector.detect(userAgent);
    const browserName = `${result.os.name} ${result.client.name}`;
    const systemData = Os.type();
    const isReactNative = userAgent.includes("okhttp") || userAgent.includes("ReactNative");
    const isFlutter = userAgent.includes("Dart");
    const isBrowser =
      userAgent.includes("Mozilla") || userAgent.includes("Chrome") || userAgent.includes("Safari");
    const clientType = req.headers["x-client-type"] == "PT";
    const user = await User.findOne({ ...filter }).select(
      "_id password name mobile email profileImage google2faStatus userType isActive companyId roleId"
    );
    if (!user) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // Check login type
    checkLoginUserType(user, loginUserType);

    if ([UserType.GUARD].includes(user.userType) && isBrowser) {
      return throwError("user.user_not_login_web", StatusCodes.FORBIDDEN);
    }
    if (
      [UserType.ADMIN, UserType.SUB_ADMIN].includes(user.userType) &&
      (isReactNative || isFlutter)
    ) {
      return throwError("user.user_not_login_app", StatusCodes.FORBIDDEN);
    }

    if (user.isActive !== 1) return throwError("user.inactive_account", StatusCodes.FORBIDDEN);

    if ([UserType.SUB_ADMIN, UserType.COMPANY_ROLE].includes(user.userType)) {
      const role = await Role.findOne({ _id: user.roleId, isDeleted: 0 });
      if (role?.status == 2) return throwError("role.role_inactive", StatusCodes.NOT_FOUND);
    }

    const isPasswordMatch = await compare(password, user.password);
    if (!isPasswordMatch)
      return throwError("validation.password_miss_match", StatusCodes.NOT_FOUND);

    // check compnay package
    await checkCompanyPackageWithoutAuth(user);

    // If Google 2FA is enabled, return response with 2FA status
    if (user.google2faStatus === 1) {
      await twoFactorGuard.open(String(user._id));
      return await prepareSuccessResponse(200, req, res, "2fa_enable");
    }

    // Generate access and refresh tokens
    const accessToken = generateJwtAccessToken(
      { id: user._id, userType: user.userType, deviceId },
      true
    );

    const refreshToken = generateJwtRefreshToken(
      { id: user._id, userType: user.userType, deviceId },
      true
    );

    // Store tokens in Redis
    await redisClient.lpush(
      String(user._id),
      JSON.stringify({ accessToken, refreshToken, systemData, ip: ipAdd })
    );
    await recordLastLogin(user._id);

    // Add User Activity
    await createUserActivity(
      user._id,
      "Sign in success",
      `Successful sign in from IP "${ipAdd}" and device is "${browserName}"`
    );

    const attendanceTimezone =
      user.userType === UserType.COMPANY ||
      user.userType === UserType.COMPANY_ROLE ||
      user.userType === UserType.SITE_MANAGEMENT ||
      user.userType === UserType.SITE_SUPERVISOR
        ? await getCompanyAttendanceTimezone(
            user.userType === UserType.COMPANY ? String(user._id) : String(user.companyId)
          )
        : undefined;

    const accountCompany = await getAccountCompany(user);
    const responseUserData = {
      _id: user._id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      profileImage: user.profileImage,
      userType: user.userType,
      roleId: user.roleId,
      google2faStatus: user.google2faStatus,
      ...(attendanceTimezone ? { attendanceTimezone } : {}),
      ...(accountCompany ?? {}),
    };

    // Handle push token (if applicable)
    if (pushToken && deviceId) {
      await PushToken.create({ userId: user._id, deviceId, pushToken });
      await createAndSubscribeNotification(user._id, pushToken, deviceId);
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "auth.login",
      { accessToken, refreshToken, user: responseUserData },
      { name: user.name }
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

// Generate google 2fa
async function generateGoogle2fa(req: Request, res: Response) {
  try {
    const userId = req.user._id;
    const user = await User.findOne({ _id: userId, isActive: 1, isDeleted: 0 });
    if (isEmpty(user)) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // check compnay package
    await checkCompanyPackageWithoutAuth(user);

    // Generate 2FA secret and QR code with custom issuer and account name
    const userIdentifier = user.email || user.mobile || "User";
    const secret = speakeasy.generateSecret({
      length: 20,
      name: `MAHAM:${userIdentifier}`
    });
    QRCode.toDataURL(secret.otpauth_url, async (err: any, data_url: any) => {
      if (err) {
        console.error("QR Code generation error:", err);
      } else {
        var d = new Date();
        d.setSeconds(d.getSeconds() + 120);
        await User.findByIdAndUpdate(userId, {
          google2faSecret: secret.base32,
        });

        return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.generate_google_2fa", {
          data_url,
          secret: secret.base32,
        });
      }
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Check google 2fa
async function google2faCheck(req: Request, res: Response) {
  try {
    const userId = req.user._id;
    const { otp } = req.body;

    const user = await User.findOne({ _id: userId, isActive: 1, isDeleted: 0 });
    if (isEmpty(user)) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // check compnay package
    await checkCompanyPackageWithoutAuth(user);

    // Verify the OTP with time window tolerance
    const isCodeValid = twofactor.verifyToken(user.google2faSecret, otp, 2); // Allow 2 time windows (±60 seconds)
    if (isCodeValid && Math.abs(isCodeValid.delta) <= 2) {
      const newStatus = user.google2faStatus === 2 ? 1 : 2;
      if (newStatus === 2) {
        await createUserActivity(userId, "Google Authenticator Off", `Google Authenticator is off`);
        await User.findByIdAndUpdate(user._id, {
          google2faStatus: newStatus,
          google2faSecret: null,
        });
      } else {
        await createUserActivity(userId, "Google Authenticator On", `Google Authenticator is On`);
      }
      await User.findByIdAndUpdate(user._id, { google2faStatus: newStatus });

      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        newStatus === 2 ? "auth.google_2fa_disable" : "auth.google_2fa_enable"
      );
    } else {
      return throwError("auth.invalid_g2a_otp", StatusCodes.BAD_REQUEST);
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

// Verify google 2fa OTP (without toggling status)
async function google2faVerify(req: Request, res: Response) {
  try {
    const userId = req.user._id;
    const { otp } = req.body;

    const user = await User.findOne({ _id: userId, isActive: 1, isDeleted: 0 });
    if (isEmpty(user)) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // check company package
    await checkCompanyPackageWithoutAuth(user);

    // Check if 2FA is enabled
    if (user.google2faStatus !== 1) {
      return throwError("auth.2fa_not_enabled", StatusCodes.BAD_REQUEST);
    }

    // Check if 2FA secret exists
    if (!user.google2faSecret) {
      return throwError("auth.2fa_secret_not_found", StatusCodes.BAD_REQUEST);
    }

    // Verify the OTP with time window tolerance
    const isCodeValid = twofactor.verifyToken(user.google2faSecret, otp, 2); // Allow 2 time windows (±60 seconds)
    if (isCodeValid && Math.abs(isCodeValid.delta) <= 2) {
      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "auth.otp_verified"
      );
    } else {
      return throwError("auth.invalid_g2a_otp", StatusCodes.BAD_REQUEST);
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

// Google2fa login
async function google2faCheckLoginTime(req: Request, res: Response) {
  try {
    const { type, email, mobile, otp, pushToken, deviceId, loginUserType } = <google2faCheckPayload>req.body;

    const filter: any = { isDeleted: 0 };
    if (type === 1 && mobile) filter.mobile = mobile;
    else if (type === 2 && email) filter.email = email;
    // Without an email or mobile number the filter would match any account.
    else return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    const user = await User.findOne(filter).select(
      "_id password name email mobile profileImage userType google2faStatus google2faSecret companyId roleId isActive"
    );
    if (isEmpty(user)) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    const ipAdd = req.ip.split(":").pop();
    const userAgent = req.get("User-Agent") || "";
    const result = detector.detect(userAgent);
    const browserName = `${result.os.name} ${result.client.type} ${result.client.name}`;
    const isReactNative = userAgent.includes("okhttp") || userAgent.includes("ReactNative");
    const isFlutter = userAgent.includes("Dart");
    const isBrowser =
      userAgent.includes("Mozilla") || userAgent.includes("Chrome") || userAgent.includes("Safari");

    // Check login type
    checkLoginUserType(user, loginUserType);

    if ([UserType.GUARD].includes(user.userType) && isBrowser) {
      return throwError("user.user_not_login_web", StatusCodes.FORBIDDEN);
    }
    if (
      [UserType.ADMIN, UserType.SUB_ADMIN].includes(user.userType) &&
      (isReactNative || isFlutter)
    ) {
      return throwError("user.user_not_login_app", StatusCodes.FORBIDDEN);
    }

    if (user.isActive !== 1) return throwError("user.inactive_account", StatusCodes.FORBIDDEN);

    if ([UserType.SUB_ADMIN, UserType.COMPANY_ROLE].includes(user.userType)) {
      const role = await Role.findOne({ _id: user.roleId, isDeleted: 0 });
      if (role?.status == 2) return throwError("role.role_inactive", StatusCodes.NOT_FOUND);
    }

    // check compnay package
    await checkCompanyPackageWithoutAuth(user);

    // Only right after a correct password, and not while the account is locked.
    await twoFactorGuard.require(String(user._id));

    // Verify OTP with time window tolerance
    const isCodeValid = twofactor.verifyToken(user.google2faSecret, otp, 2); // Allow 2 time windows (±60 seconds)
    if (isCodeValid && Math.abs(isCodeValid.delta) <= 2) {
      // One code, one sign-in: the window closes, so the same code can't be used again.
      await twoFactorGuard.close(String(user._id), true);
      // The device id goes in the tokens as with a password sign-in, so signing out by device works.
      const accessToken = generateJwtAccessToken({ id: user._id, userType: user.userType, deviceId }, true);

      const refreshToken = generateJwtRefreshToken({ id: user._id, userType: user.userType, deviceId }, true);
      const systemData = Os.type();
      await redisClient.lpush(
        String(user._id),
        JSON.stringify({ accessToken, refreshToken, systemData, ip: ipAdd })
      );
      await recordLastLogin(user._id);
      await createUserActivity(
        user._id,
        "Sign in success",
        `Successful sign in from IP "${ipAdd}" and device is "${browserName}"`
      );

      if (pushToken && deviceId) {
        await PushToken.create({ userId: user._id, deviceId, pushToken });
        await createAndSubscribeNotification(user._id, pushToken, deviceId);
      }

      const attendanceTimezone =
        user.userType === UserType.COMPANY ||
        user.userType === UserType.COMPANY_ROLE ||
        user.userType === UserType.SITE_SUPERVISOR ||
        user.userType === UserType.SITE_MANAGEMENT
          ? await getCompanyAttendanceTimezone(
              user.userType === UserType.COMPANY ? String(user._id) : String(user.companyId)
            )
          : undefined;

      const accountCompany = await getAccountCompany(user);
      const responseUserData = {
        _id: user._id,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        profileImage: user.profileImage,
        userType: user.userType,
        roleId: user.roleId,
        google2faStatus: user.google2faStatus,
        ...(attendanceTimezone ? { attendanceTimezone } : {}),
        ...(accountCompany ?? {}),
      };

      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "auth.login",
        { accessToken, refreshToken, user: responseUserData },
        { name: user.name }
      );
    } else {
      await twoFactorGuard.recordFailure(String(user._id));
      return throwError("auth.invalid_g2a_otp", StatusCodes.BAD_REQUEST);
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

// Forgot password
async function forgotPassword(req: Request, res: Response) {
  try {
    const { type, email, mobile, loginUserType } = <ForgotPasswordBodyPayload>req.body;

    let filter: any = { isDeleted: 0, isActive: 1 };
    let data = "";
    if (type == 1) {
      filter.mobile = mobile;
      data = mobile;
    } else if (type == 2) {
      filter.email = email;
      data = email;
    }

    let isValidUser = await User.findOne(filter);

    if (isEmpty(isValidUser))
      return throwError(
        `${type == 1 ? "validation.mobile_invalid" : "validation.email_invalid"}`,
        StatusCodes.BAD_REQUEST
      );

    // Check login type
    checkLoginUserType(isValidUser, loginUserType);

    // check compnay package
    await checkCompanyPackageWithoutAuth(isValidUser);
    const token = await generateOtpToken(
      data,
      type,
      tokenVerificationType.FORGOT_PASSWORD,
      isValidUser?._id.toString()
    );

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      type == 1 ? "auth.mobile_otp_send" : "auth.email_otp_send",
      { token, verifyType: tokenVerificationType.FORGOT_PASSWORD, type }
    );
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

// Verify OTP
async function verifyOtp(req: Request, res: Response) {
  const { otp, token, type, verifyType, loginUserType } = <VerifyOtpBodyPayload>req.body;

  try {
    let verifiedToken = null;
    let isVerified = false;

    const result = await verifyOtpByType(otp, token, type, verifyType, loginUserType);
    if (result.error) throwError(result.error, 422);
    verifiedToken = result.data;
    isVerified = true;

    if (!isVerified) throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.otp_verified", {
      token: verifiedToken,
    });
  } catch (error: any) {
    return await prepareErrorResponse(req, res, error?.message, error?.statusCode);
  }
}

// Resend OTP
async function resendOtp(req: Request, res: Response) {
  try {
    const { type, preToken, loginUserType } = <ResendOtpBodyPayload>req.body;
    const { token, verifyType } = await resendOTP(preToken, type, loginUserType);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      type === 1 ? "auth.mobile_otp_send" : "auth.email_otp_send",
      { token, verifyType }
    );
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

// Reset password
async function resetPassword(req: Request, res: Response) {
  try {
    const { password, token, type, loginUserType } = <ChangePasswordBodyPayload>req.body;
    let filter: any = {};

    // Get the token data from Redis
    const tokenData = await redisClient.get(token);
    if (!tokenData) return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

    const {
      data,
      type: tokenType,
      verifyType,
      isEmailVerified,
      isMobileVerified,
    } = JSON.parse(tokenData);

    // Token validation
    if (tokenType !== type) return throwError("auth.invalid_type", StatusCodes.BAD_REQUEST);
    if (verifyType !== 1) return throwError("auth.invalid_token", StatusCodes.BAD_REQUEST);
    if (type == 1 && !isMobileVerified)
      return throwError("auth.mobile_not_verified", StatusCodes.BAD_REQUEST);
    if (type == 2 && !isEmailVerified)
      return throwError("auth.email_not_verified", StatusCodes.BAD_REQUEST);

    // Determine search field
    if (type === 1) {
      filter.mobile = data;
    }
    if (type === 2) {
      filter.email = data;
    }

    const user = await User.findOne(filter);
    if (isEmpty(user)) return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // Check login type
    checkLoginUserType(user, loginUserType);

    // check compnay package
    await checkCompanyPackageWithoutAuth(user);

    // Prevent reusing same password
    const isPasswordMatch = await compare(password, user.password);
    if (isPasswordMatch) return throwError("validation.same_password", StatusCodes.CONFLICT);

    // Hash and update password
    const hazedPassword = bcryptPassword(password);
    await User.findOneAndUpdate(filter, { $set: { password: hazedPassword } });

    // Remove only the specific token from Redis list
    await redisClient.del(token);
    await emitForceLogout(user._id.toString(), "Your password has been changed");
    await invalidateAllUserTokens(user._id.toString());

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.password_updated");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Change password
async function changePassword(req: Request, res: Response) {
  try {
    const token = getAccessToken(req); // Get access token from header
    const userId = String(req.user._id);
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(userId);
    if (!user) return throwError("validation.user_not_found", StatusCodes.NOT_FOUND);

    const passwordMatch = await compare(currentPassword, user.password);
    if (!passwordMatch)
      return throwError("validation.current_password_wrong", StatusCodes.BAD_REQUEST);

    const isSamePassword = await compare(newPassword, user.password);
    if (isSamePassword) return throwError("validation.same_password", StatusCodes.CONFLICT);

    // Hash new password
    const hashedPassword = bcryptPassword(newPassword);
    await User.findByIdAndUpdate(userId, { $set: { password: hashedPassword } });

    // Filter Redis tokens to keep only the current one
    const redisKey = userId;
    const redisTokens = await redisClient.lrange(redisKey, 0, -1);

    for (const item of redisTokens) {
      try {
        const parsed = JSON.parse(item);
        if (parsed.accessToken !== token) {
          // Remove non-matching token using LREM
          // await emitForceLogout(user._id.toString(), "Your company account has been deactivated");
          await redisClient.lrem(userId, 0, item);
        }
      } catch {
        // Optional: remove invalid JSON items
        await redisClient.lrem(userId, 0, item);
      }
    }

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.password_updated");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get refresh token
async function refreshToken(req: Request, res: Response) {
  try {
    const token = getAccessToken(req);

    let decoded: { id: string };
    try {
      decoded = verify(token, ENV.JWT_REFRESH_SECRET) as { id: string };
    } catch (error) {
      return throwError("auth.refresh_token_expired", StatusCodes.UNAUTHORIZED);
    }

    if (!decoded || !decoded.id) {
      return throwError("auth.token_expired", StatusCodes.UNAUTHORIZED);
    }
    const storedTokens = await redisClient.lrange(String(decoded.id), 0, -1);
    if (!storedTokens.length) {
      return throwError("auth.token_not_found", StatusCodes.UNAUTHORIZED);
    }

    const tokenIndex = storedTokens.findIndex((storedToken) => {
      const parsedToken = JSON.parse(storedToken);
      return parsedToken.refreshToken === token;
    });

    if (tokenIndex === -1) {
      return throwError("auth.token_not_found", StatusCodes.UNAUTHORIZED);
    }

    let userInDb = await findUser(decoded?.id);
    if (isEmpty(userInDb)) return throwError("user.user_not_found", StatusCodes.UNAUTHORIZED);

    // check compnay package
    await checkCompanyPackageWithoutAuth(userInDb);

    // Generate new access token and refresh token
    const newAccessToken = generateJwtAccessToken({ id: decoded.id });
    const newRefreshToken = generateJwtRefreshToken({ id: decoded.id });

    // Add the new token
    const newTokenData = JSON.stringify({
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
    await redisClient.lrem(String(decoded.id), 1, storedTokens[tokenIndex]);
    await redisClient.lpush(String(decoded.id), newTokenData);

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.generate_refresh_token", {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Logout
async function logOut(req: Request, res: Response) {
  try {
    const deviceId = req.query.deviceId as string;
    const ipAdd = req.ip.split(":").pop();
    const userAgent = req.get("User-Agent");
    const result = detector.detect(userAgent);
    const browserName = `${result.os.name} ${result.client.type} ${result.client.name}`;

    const userId = req.user._id;
    const token = getAccessToken(req);

    const storedTokens = await redisClient.lrange(String(req?.user?._id), 0, -1);
    if (!storedTokens.length) return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

    const tokenIndex = storedTokens.findIndex((storedToken) => {
      const parsedToken = JSON.parse(storedToken);
      return parsedToken.accessToken === token;
    });
    if (tokenIndex === -1) return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

    await redisClient.lrem(String(req?.user?._id), 1, storedTokens[tokenIndex]);
    await createUserActivity(
      userId,
      "Logout success",
      `Successful logout from IP "${ipAdd}" and device is "${browserName}"`
    );

    await deleteAndUnsubscribeNotifcation(userId, deviceId);
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "auth.logout", null, {
      roleName: "User",
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Combined forget password for guard, site, supervisor, and sub-admin (Company/Supervisor/Admin/Sites only)
async function resetUserPassword(req: Request, res: Response) {
  try {
    const { userId, newPassword } = req.body;
    const loggedInUser = req.user;

    // Validate userId is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return throwError("user.invalid_user_id", StatusCodes.BAD_REQUEST);
    }

    // Re-fetch 2FA status from DB (JWT user may omit fields; OTP is verified via /google-2fa-verify)
    const loggedInUserRecord = await User.findById(loggedInUser._id).select(
      "google2faStatus userType companyId _id"
    );
    if (isEmpty(loggedInUserRecord)) {
      return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
    }

    // Check if logged-in user has 2FA enabled (OTP verified separately on /google-2fa-verify)
    if (loggedInUserRecord.google2faStatus !== 1) {
      return throwError("auth.2fa_required_for_password_reset", StatusCodes.FORBIDDEN);
    }

    // Note: The actual 2FA secret validation happens in the /google-2fa-verify endpoint
    // which is called before this endpoint in the frontend flow

    // Find the target user and determine their role
    const targetUser = await User.findOne({
      _id: userId,
      isDeleted: 0,
    }).select("_id name email mobile userType companyId isActive");

    if (isEmpty(targetUser)) {
      return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
    }

    // Check if target user is active
    if (targetUser.isActive !== 1) {
      return throwError("user.inactive_account", StatusCodes.FORBIDDEN);
    }

    // ADMIN restrictions: Cannot reset SITES, GUARD, or SUPERVISOR passwords
    if (loggedInUserRecord.userType === UserType.ADMIN) {
      if ([UserType.GUARD, UserType.SITE_SUPERVISOR, UserType.COMPANY_ROLE].includes(targetUser.userType)) {
        return throwError("auth.admin_cannot_reset_guard_site_password", StatusCodes.FORBIDDEN);
      }
    }

    // SUB_ADMIN restrictions: Cannot reset SITES, GUARD, or SUPERVISOR passwords
    if (loggedInUserRecord.userType === UserType.SUB_ADMIN) {
      if ([UserType.GUARD, UserType.SITE_SUPERVISOR, UserType.COMPANY_ROLE].includes(targetUser.userType)) {
        return throwError("auth.subadmin_cannot_reset_guard_site_password", StatusCodes.FORBIDDEN);
      }
    }

    // Two-layer permission validation:
    // Layer 1 (Middleware): Checks if user has AT LEAST ONE password change permission (gate-keeping)
    // Layer 2 (Controller): Validates the SPECIFIC permission for the target user type    
    if ([UserType.SUB_ADMIN, UserType.COMPANY_ROLE].includes(loggedInUserRecord.userType)) {

      // Get permission map for the logged-in user type
      const permissionMap = getPasswordResetPermissionMap(loggedInUserRecord.userType);
      const requiredPermission = permissionMap[targetUser.userType as UserType];

      // undefined means this target user type is explicitly forbidden for this caller
      // (e.g. SUB_ADMIN cannot reset ADMIN passwords — no permission exists for that)
      if (requiredPermission === undefined) {
        return throwError("auth.no_permission_to_reset_password", StatusCodes.FORBIDDEN);
      }

      const hasPermission = await isPermission(
        loggedInUserRecord._id.toString(),
        loggedInUserRecord.userType,
        { [loggedInUserRecord.userType]: [requiredPermission] }
      );

      if (!hasPermission) {
        return throwError("auth.no_permission_to_reset_password", StatusCodes.FORBIDDEN);
      }
    }

    // Check if user is attempting to change their own password
    if (
      isChangingOwnPassword(
        loggedInUserRecord._id,
        targetUser._id,
        loggedInUserRecord.userType,
        targetUser.userType
      )
    ) {
      return throwError("auth.cannot_change_own_password", StatusCodes.FORBIDDEN);
    }


    // Validate authorization using positive inclusion logic
    validatePasswordResetAuthorization(
      loggedInUserRecord.userType,
      loggedInUserRecord._id,
      loggedInUserRecord.companyId,
      targetUser.companyId
    );

    // Hash and update password
    const hashedPassword = bcryptPassword(newPassword);
    await User.findByIdAndUpdate(userId, { $set: { password: hashedPassword } });

    // Force logout the target user from all devices
    const logoutMessage = "auth.password_reset_by_admin";
    await emitForceLogout(targetUser._id.toString(), logoutMessage);
    await invalidateAllUserTokens(targetUser._id.toString());

    // Get user type information from helper
    const userTypeInfo = getUserTypeInfo(targetUser.userType);

    // Create activity log
    const activityTitle = `${userTypeInfo.activityLabel} password reset`;
    const activityDescription = `Password reset for ${userTypeInfo.label.toLowerCase()} "${targetUser.name}" (${targetUser.email || targetUser.mobile
      })`;
    await createUserActivity(loggedInUserRecord._id, activityTitle, activityDescription);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      userTypeInfo.successKey,
      null,
      { [userTypeInfo.nameKey]: targetUser.name }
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

export default {
  ping,
  loginUser,
  generateGoogle2fa,
  google2faCheck,
  google2faVerify,
  google2faCheckLoginTime,
  forgotPassword,
  verifyOtp,
  resendOtp,
  resetPassword,
  changePassword,
  refreshToken,
  logOut,
  resetUserPassword,
};
