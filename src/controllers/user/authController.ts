import { Request, Response } from "express";
import { User } from "../../models/userModel";
import { compare } from "bcrypt";
import DeviceDetector from "node-device-detector";
import Os from "os";
import redisClient from "../../utils/helper/redisHelper";
import { PushToken } from "../../models/pushTokenModel";
import QRCode from "qrcode";
import speakeasy from "speakeasy";
import {
  ChangePasswordBodyPayload,
  ForgotPasswordBodyPayload,
  google2faCheckPayload,
  ResendOtpBodyPayload,
  SignInBodyPayload,
  SignInHeaderPayload,
  VerifyOtpBodyPayload,
} from "../../utils/interface/user";
import * as twofactor from "node-2fa";
import { isEmpty } from "lodash";
import {
  generateJwtAccessToken,
  generateJwtRefreshToken,
  getAccessToken,
} from "../../middlewares/jwtAuth";
import {
  deleteAndUnsubscribeNotifcation,
  subscribeNotificationTopic,
} from "../../utils/helper/notificationHelper";
import {
  generateOtpToken,
  resendOTP,
  verifyOtpByType,
} from "../../utils/helper/otpHelper";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import { createUserActivity, findUser } from "../../utils/helper/userHelper";
import {
  prepareErrorResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { verify } from "jsonwebtoken";
import { ENV } from "../../utils/config/envConfig";
import { StatusCodes } from "http-status-codes";

const detector = new DeviceDetector({
  clientIndexes: true,
  deviceIndexes: true,
  deviceAliasCode: false,
});

// Auth Ping
async function ping(req: Request, res: Response) {
  return await prepareSuccessResponse(
    StatusCodes.OK,
    req,
    res
    // AppString.doctor_ping
  );
}

// Login User
async function loginUser(req: Request, res: Response) {
  try {
    const { language } = <SignInHeaderPayload>req.headers;
    if (language) req.i18n.changeLanguage(language);
    const { type, email, mobile, password, pushToken, deviceId } = <SignInBodyPayload>req.body;

    const filter: any = { isDeleted: 0 };
    if (type === 1) filter.mobile = mobile;
    else if (type === 2) filter.email = email;

    const user = await User.findOne({ ...filter }).select(
      "_id password firstName lastName userName mobile email profileImage google2faStatus userType isActive"
    );

    if (isEmpty(user))
      return throwError("user.user_not_found", StatusCodes.NOT_FOUND);
    if (user.isActive !== 1)
      return throwError("user.inactive_account", StatusCodes.FORBIDDEN);

    const isPasswordMatch = await compare(password, user.password);
    if (!isPasswordMatch)
      return throwError("auth.password_miss_match", StatusCodes.UNAUTHORIZED);

    // Get user's IP and browser details
    const ipAdd = req.ip.split(":").pop();
    const userAgent = req.get("User-Agent") || "";
    const result = detector.detect(userAgent);
    const browserName = `${result.os.name} ${result.client.name}`;
    const systemData = Os.type();

    // Generate access and refresh tokens
    const accessToken = generateJwtAccessToken(
      { id: user._id, userType: user.userType },
      true
    );

    const refreshToken = generateJwtRefreshToken(
      { id: user._id, userType: user.userType },
      true
    );

    // If Google 2FA is enabled, return response with 2FA status
    if (user.google2faStatus === 1) {
      return res.json(
        await prepareSuccessResponse(200, req, res, "2fa_enable")
      );
    }

    // Store tokens in Redis
    await redisClient.lpush(
      String(user._id),
      JSON.stringify({ accessToken, refreshToken, systemData, ip: ipAdd })
    );

    // Add User Activity
    await createUserActivity(
      user._id,
      "Sign in success",
      `Successful sign in from IP "${ipAdd}" and device is "${browserName}"`
    );

    const responseUserData = {
      _id: user._id,
      userName: user.userName,
      email: user.email,
      mobile: user.mobile,
      profileImage: user.profileImage,
      userType: user.userType,
      google2faStatus: user.google2faStatus,
    };

    // Handle push token (if applicable)
    if (pushToken && deviceId) {
      await PushToken.create({ userId: user._id, deviceId, pushToken });
      await subscribeNotificationTopic([pushToken], user._id);
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "auth.login",
      { accessToken, refreshToken, user: responseUserData },
      { name: user.userName }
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
    const email = req.user.email;
    const user = await User.findOne({ email: email, isDeleted: 0 });
    if (isEmpty(user))
      return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // Generate 2FA secret and QR code
    const secret = speakeasy.generateSecret({ length: 20 });
    QRCode.toDataURL(secret.otpauth_url, async (err: any, data_url: any) => {
      if (err) {
        console.error("QR Code generation error:", err);
      } else {
        var d = new Date();
        d.setSeconds(d.getSeconds() + 120);
        await User.findByIdAndUpdate(user._id, {
          google2faSecret: secret.base32,
        });

        return await prepareSuccessResponse(
          StatusCodes.OK,
          req,
          res,
          "auth.generate_google_2fa",
          {
            data_url,
            secret: secret.base32,
          }
        );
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
    const { email, otp } = <google2faCheckPayload>req.body;

    const user = await User.findOne({ email: email, isDeleted: 0 });
    if (isEmpty(user))
      return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // Verify the OTP
    const isCodeValid = twofactor.verifyToken(user.google2faSecret, otp);
    if (isCodeValid && isCodeValid.delta == 0) {
      const newStatus = user.google2faStatus === 0 ? 1 : 0;
      if (newStatus === 0) {
        await createUserActivity(
          userId,
          "Google Authenticator Off",
          `Google Authenticator is off`
        );
        await User.findByIdAndUpdate(user._id, {
          google2faStatus: newStatus,
          google2faSecret: null,
        });
      } else {
        await createUserActivity(
          userId,
          "Google Authenticator On",
          `Google Authenticator is On`
        );
      }
      await User.findByIdAndUpdate(user._id, { google2faStatus: newStatus });

      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        newStatus === 0 ? "auth.google_2fa_disable" : "auth.google_2fa_enable"
      );
    } else {
      return throwError("auth.invalid_otp", StatusCodes.BAD_REQUEST);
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
    const { email, otp } = <google2faCheckPayload>req.body;
    const user = await User.findOne({ email }).select(
      "_id password userName email google2faStatus google2faSecret"
    );
    if (isEmpty(user))
      return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    const ipAdd = req.ip.split(":").pop();
    const userAgent = req.get("User-Agent");
    const result = detector.detect(userAgent);
    const browserName = `${result.os.name} ${result.client.type} ${result.client.name}`;

    // Verify OTP
    const isCodeValid = twofactor.verifyToken(user.google2faSecret, otp);
    if (isCodeValid && isCodeValid.delta == 0) {
      const accessToken = generateJwtAccessToken(
        { id: user._id, userType: user.userType },
        true
      );

      const refreshToken = generateJwtRefreshToken(
        { id: user._id, userType: user.userType },
        true
      );
      const systemData = Os.type();
      await redisClient.lpush(
        String(user._id),
        JSON.stringify({ accessToken, refreshToken, systemData, ip: ipAdd })
      );
      await createUserActivity(
        user._id,
        "Sign in success",
        `Successful sign in from IP "${ipAdd}" and device is "${browserName}"`
      );

      const responseUserData = {
        _id: user._id,
        userName: user.userName,
        email: user.email,
        mobile: user.mobile,
        profileImage: user.profileImage,
        userType: user.userType,
      };

      return await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "auth.login",
        { accessToken, refreshToken, user: responseUserData },
        { name: user.userName }
      );
    } else {
      return throwError("auth.invalid_otp", StatusCodes.BAD_REQUEST);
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
    const { type, email, mobile } = <ForgotPasswordBodyPayload>req.body;

    let filter = {};
    let data = "";
    if (type == 1) {
      filter = { mobile };
      data = mobile;
    } else if (type == 2) {
      filter = { email };
      data = email;
    }

    let isValidUser = await User.findOne(filter);

    if (isEmpty(isValidUser))
      return throwError(
        `${type == 1 ? "validation.mobile_invalid" : "validation.email_invalid"
        }`,
        StatusCodes.BAD_REQUEST
      );
    const token = await generateOtpToken(data, type, 2);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      type == 1 ? "mobile_otp_send" : "email_otp_send",
      { token },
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

// Verify OTP
async function verifyOtp(req: Request, res: Response) {
  const { otp, token, type, mainToken, serviceType } = <VerifyOtpBodyPayload>(
    req.body
  );

  try {
    let parsedTokenData: any;

    if (mainToken) {
      const isValidToken = await redisClient.get(mainToken);
      parsedTokenData = JSON.parse(isValidToken || "null");
      if (!parsedTokenData)
        throwError(
          "auth.fail_otp_verification",
          StatusCodes.UNPROCESSABLE_ENTITY
        );
    }

    let verifiedToken = null;
    let isVerified = false;

    const isEmail = parsedTokenData?.email;
    const isMobile = parsedTokenData?.mobile;

    if (!isEmail && !isMobile) {
      const result = await verifyOtpByType(otp, token, type, serviceType);
      if (result.error) throwError(result.error, 422);
      verifiedToken = result.data;
      isVerified = true;
    }

    if (isEmail || isMobile) {
      const tokenDataRaw = await redisClient.get(token);
      if (!tokenDataRaw)
        throwError(
          "auth.fail_otp_verification",
          StatusCodes.UNPROCESSABLE_ENTITY
        );

      const { otp: redisOtp, type: redisType, data } = JSON.parse(tokenDataRaw);

      if (type !== redisType || otp != redisOtp)
        throwError("invalid_otp", StatusCodes.BAD_REQUEST);

      const mainTokenDataRaw = await redisClient.get(mainToken!);
      if (!mainTokenDataRaw)
        throwError(
          "auth.fail_otp_verification",
          StatusCodes.UNPROCESSABLE_ENTITY
        );

      const mainTokenData = JSON.parse(mainTokenDataRaw);
      const updatedData = {
        ...mainTokenData,
        ...(isEmail ? { isMobileVerified: true, mobile: data } : {}),
        ...(isMobile ? { isEmailVerified: true, email: data } : {}),
      };

      await redisClient.set(mainToken!, JSON.stringify(updatedData));
      await redisClient.del(token);
      isVerified = true;
    }

    const finalToken = mainToken || verifiedToken;
    if (!isVerified)
      throwError(
        "auth.fail_otp_verification",
        StatusCodes.UNPROCESSABLE_ENTITY
      );

    return res.json(
      await prepareSuccessResponse(
        StatusCodes.OK,
        req,
        res,
        "auth.otp_verified",
        { token: finalToken }
      )
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message,
      error?.statusCode
    );
  }
}

// Resend OTP
async function resendOtp(req: Request, res: Response) {
  try {
    const { type, preToken } = <ResendOtpBodyPayload>req.body;
    const serviceType = Number(preToken.split("-")[2]);
    let token: string = "";
    // Sign up service 1 | Forgot password service 2
    token = await resendOTP(preToken, type, serviceType);

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      type === 1 ? "mobile_otp_resend" : "email_otp_resend",
      { token },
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

// Reset password
async function resetPassword(req: Request, res: Response) {
  try {
    const { password, token, type } = <ChangePasswordBodyPayload>req.body;
    let filter: any = {};

    // Get the token data from Redis
    const tokenData = await redisClient.get(token);
    if (!tokenData)
      return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

    const {
      data,
      type: tokenType,
      serviceType,
      userId,
    } = JSON.parse(tokenData);

    // Token validation
    if (tokenType !== type)
      return throwError("auth.invalid_type", StatusCodes.BAD_REQUEST);
    if (serviceType !== 2)
      return throwError("auth.invalid_type", StatusCodes.BAD_REQUEST);

    // Determine search field
    if (type === 1) {
      filter.mobile = data;
    }
    if (type === 2) {
      filter.email = data;
    }

    const user = await User.findOne(filter);
    if (isEmpty(user))
      return throwError("user.user_not_found", StatusCodes.NOT_FOUND);

    // Prevent reusing same password
    const isPasswordMatch = await compare(password, user.password);
    if (isPasswordMatch)
      return throwError("auth.same_password", StatusCodes.CONFLICT);

    // Hash and update password
    const hazedPassword = bcryptPassword(password);
    await User.findOneAndUpdate(filter, { $set: { password: hazedPassword } });

    // Remove only the specific token from Redis list
    // if (userId) {
    //   const storedTokens = await redisClient.lrange(String(userId), 0, -1);
    //   for (const storedToken of storedTokens) {
    //     const parsedToken = JSON.parse(storedToken);
    //     if (parsedToken?.refreshToken === token || parsedToken?.accessToken === token) {
    //       await redisClient.lrem(String(userId), 1, storedToken);
    //       break;
    //     }
    //   }
    // }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "auth.password_updated"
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

// Change password
async function changePassword(req: Request, res: Response) {
  try {
    let userId = req.user._id;
    let { currentPassword, newPassword } = req.body;

    let findData = await User.findById(userId);

    const PasswordMatch = await compare(currentPassword, findData.password);
    if (!PasswordMatch)
      return throwError("auth.password_miss_match", StatusCodes.BAD_REQUEST);

    const isPasswordMatch = await compare(newPassword, findData.password);
    if (isPasswordMatch)
      return throwError("auth.same_password", StatusCodes.CONFLICT);

    const hazedPassword = bcryptPassword(newPassword);

    await User.findByIdAndUpdate(userId, { $set: { password: hazedPassword } });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "auth.password_updated"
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
    if (isEmpty(userInDb))
      return throwError("user.user_not_found", StatusCodes.UNAUTHORIZED);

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

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "auth.generate_refresh_token",
      {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      }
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

// Logout
async function logOut(req: Request, res: Response) {
  try {
    const ipAdd = req.ip.split(":").pop();
    const userAgent = req.get("User-Agent");
    const result = detector.detect(userAgent);
    const browserName = `${result.os.name} ${result.client.type} ${result.client.name}`;

    const userId = req.user._id;
    const token = getAccessToken(req);

    const storedTokens = await redisClient.lrange(
      String(req?.user?._id),
      0,
      -1
    );
    if (!storedTokens.length)
      return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

    const tokenIndex = storedTokens.findIndex((storedToken) => {
      const parsedToken = JSON.parse(storedToken);
      return parsedToken.accessToken === token;
    });
    if (tokenIndex === -1)
      return throwError("auth.token_not_found", StatusCodes.NOT_FOUND);

    await redisClient.lrem(String(req?.user?._id), 1, storedTokens[tokenIndex]);
    await createUserActivity(
      userId,
      "Logout success",
      `Successful logout from IP "${ipAdd}" and device is "${browserName}"`
    );

    await deleteAndUnsubscribeNotifcation(userId);
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "auth.logout",
      null,
      { roleName: "User" }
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
  google2faCheckLoginTime,
  forgotPassword,
  verifyOtp,
  resendOtp,
  resetPassword,
  changePassword,
  refreshToken,
  logOut,
};
