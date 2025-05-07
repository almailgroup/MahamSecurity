import { Request, Response } from "express";
import { prepareSuccessResponse } from "../../utils/responseHandler";
import { AppString } from "../../utils/common/AppString";
import { User } from "../../models/userModel";
import { throwError } from "../../utils/common";
import { compare } from "bcrypt";
import DeviceDetector from "node-device-detector";
import Os from "os";
import {
  createUserActivity,
  generateJwtAccessToken,
  generateJwtRefreshToken,
  generateOtpToken,
  subscribeNotificationTopic,
} from "../../utils/commonUtils";
import redisClient from "../../utils/redisHelper";
import { UserActivities } from "../../models/userActivitiesModel";
import { PushToken } from "../../models/pushTokenModel";
import { Types } from "mongoose";
import QRCode from "qrcode";
import speakeasy from "speakeasy";
import {
  ForgotPasswordBodyPayload,
  GenerateGoogle2faBodyPayload,
  google2faCheckPayload,
  SignInBodyPayload,
} from "../../utils/interface/user";
import * as twofactor from "node-2fa";

const detector = new DeviceDetector({
  clientIndexes: true,
  deviceIndexes: true,
  deviceAliasCode: false,
});

// Auth Ping
async function ping(req: Request, res: Response) {
  return await prepareSuccessResponse(200, req, res, AppString.doctor_ping);
}

// Login User
async function loginUser(req: Request, res: Response) {
  const { type, email, mobile, password, pushToken, deviceId } = <
    SignInBodyPayload
  >req.body;

  const filter: any = { isDeleted: 0 };
  if (type === 1) filter.mobile = mobile;
  else if (type === 2) filter.email = email;
  else return throwError(AppString.invalid_type, 400);

  const user = await User.findOne({ ...filter, isDeleted: 0 }).select(
    "_id password firstName lastName userName mobile email profileImage google2faStatus userType isActive"
  );

  if (!user) return throwError(AppString.not_found("User"), 404);
  if (user.isActive !== 1) return throwError(AppString.inactive_account, 403);

  const isPasswordMatch = await compare(password, user.password);
  if (!isPasswordMatch) return throwError(AppString.password_miss_match, 409);

  const ipAdd = req.ip.split(":").pop();
  const userAgent = req.get("User-Agent") || "";
  const result = detector.detect(userAgent);
  const browserName = `${result.os.name} ${result.client.name}`;
  const systemData = Os.type();

  const accessToken = generateJwtAccessToken(
    { id: user._id, userType: user.userType },
    true
  );

  const refreshToken = generateJwtRefreshToken(
    { id: user._id, userType: user.userType },
    true
  );

  if (user.google2faStatus === 1) {
    return res.json(await prepareSuccessResponse(200, req, res, "2fa_enable"));
  }

  // Store tokens in Redis
  await redisClient.lpush(
    String(user._id),
    JSON.stringify({ accessToken, refreshToken, systemData, ip: ipAdd })
  );

  // Add User Activity
  await UserActivities.create({
    userId: user._id,
    title: "Sign in success",
    description: `Successful sign in from IP "${ipAdd}" and device is "${browserName}"`,
  });

  const responseUserData = {
    _id: user._id,
    userName: user.userName,
    email: user.email,
    mobile: user.mobile,
    profileImage: user.profileImage,
    userType: user.userType,
  };

  // Handle push token (if applicable)
  if (pushToken && deviceId) {
    await PushToken.create({ userId: user._id, deviceId, pushToken });
    await subscribeNotificationTopic([pushToken], user._id);
  }

  return await prepareSuccessResponse(
    200,
    req,
    res,
    AppString.login(`${user.firstName} ${user.lastName}`),
    { accessToken, refreshToken, user: responseUserData }
  );
}

async function generateGoogle2fa(req: Request, res: Response) {
  const { email } = <GenerateGoogle2faBodyPayload>req.body;
  const user = await User.findOne({ email: email, isDeleted: 0 });
  if (!user) return throwError(AppString.not_found("User"), 404);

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

      return res.json(
        await prepareSuccessResponse(
          200,
          req,
          res,
          AppString.generate_google_2fa,
          {
            data_url,
            secret: secret.base32,
          }
        )
      );
    }
  });
}

async function google2faCheck(req: Request, res: Response) {
  const userId = req.user._id;
  const { email, otp } = <google2faCheckPayload>req.body;

  const user = await User.findOne({ email: email, isDeleted: 0 });
  if (!Types.ObjectId.isValid(user._id))
    return throwError(AppString.not_found("User"), 404);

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

    return res.json(
      await prepareSuccessResponse(
        200,
        req,
        res,
        newStatus === 0
          ? AppString.google_2fa_disable
          : AppString.google_2fa_enable
      )
    );
  } else {
    return throwError(AppString.invalid_otp);
  }
}

async function google2faCheckLoginTime(req: Request, res: Response) {
  const { email, otp } = <google2faCheckPayload>req.body;
  const user = await User.findOne({ email }).select(
    "_id password userName email google2faStatus google2faSecret"
  );
  if (!user) return throwError(AppString.not_found("User"), 404);

  const ipAdd = req.ip.split(":").pop();
  const userAgent = req.get("User-Agent");
  const result = detector.detect(userAgent);
  const browserName = `${result.os.name} ${result.client.type} ${result.client.name}`;

  const isCodeValid = twofactor.verifyToken(user.google2faSecret, otp);
  if (isCodeValid && isCodeValid.delta == 0) {
    const token = generateJwtAccessToken({ id: user._id });
    const systemData = Os.type();
    await redisClient.lpush(
      String(user._id),
      JSON.stringify({ accessToken: token, systemData })
    );
    await createUserActivity(
      user._id,
      "Sign in success",
      `Successful sign in from IP "${ipAdd}" and device is "${browserName}"`
    );

    return res.json(
      await prepareSuccessResponse(
        200,
        req,
        res,
        AppString.login(user.userName),
        {
          _id: user._id,
          userName: user.userName,
          email: user.email,
          google2faStatus: user.google2faStatus,
          accessToken: token,
        }
      )
    );
  } else {
    return throwError(AppString.invalid("OTP"), 400);
  }
}

async function forgotPassword(req: Request, res: Response) {
  const { type, email, mobile } = <ForgotPasswordBodyPayload>req.body;

  let filter = {};
  let data = "";
  if (type == 1) {
    filter = { mobile };
    data = mobile;
  } else if (type == 2) {
    filter = { email };
    data = email;
  } else return throwError(AppString.invalid_type, 400);

  let isValidUser = await User.findOne(filter);

  if (!isValidUser?._id && !isValidUser?._id)
    return throwError(
      AppString.please_enter(`valid ${type == 1 ? "mobile" : "email"}`)
    );
  const token = await generateOtpToken(data, type, 2);

  return res.json(
    await prepareSuccessResponse(
      200,
      req,
      res,
      AppString.otp_send(type == 1 ? "mobile" : "email"),
      { token }
    )
  );
}

async function logOut(req: Request, res: Response) {
  return await prepareSuccessResponse(200, req, res, AppString.logout("User"));
}

export default {
  ping,
  loginUser,
  generateGoogle2fa,
  google2faCheck,
  google2faCheckLoginTime,
  forgotPassword,
  logOut,
};
