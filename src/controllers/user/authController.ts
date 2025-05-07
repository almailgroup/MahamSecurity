import { Request, Response } from "express";
import { prepareSuccessResponse } from "../../utils/responseHandler";
import { AppString } from "../../utils/common/AppString";
import { User } from "../../models/userModel";
import { throwError } from "../../utils/common";
import { compare } from "bcrypt";
import DeviceDetector from "node-device-detector";
import Os from "os";
import {
  generateJwtAccessToken,
  generateJwtRefreshToken,
  subscribeNotificationTopic,
} from "../../utils/commonUtils";
import redisClient from "../../utils/redisHelper";
import { UserActivities } from "../../models/userActivitiesModel";
import { PushToken } from "../../models/pushTokenModel";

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
  const { type, email, mobile, password, pushToken, deviceId } = req.body;

  const filter: any = { isDeleted: 0 };
  if (type === 1) filter.mobile = mobile;
  else if (type === 2) filter.email = email;
  else return throwError("Invalid login type", 400);

  const user = await User.findOne({ ...filter, isDeleted: 0 }).select(
    "_id password firstName lastName email mobile profileImage google2faStatus userType isActive"
  );

  if (!user) return throwError(AppString.not_found("User"), 404);
  if (user.isActive !== 1) return throwError("Your account is inactive", 403);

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
    name: `${user.firstName} ${user.lastName}`,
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

async function logOut(req: Request, res: Response) {
  return res.json(
    await prepareSuccessResponse(200, req, res, AppString.logout("Doctor"))
  );
}

export default {
  ping,
  loginUser,
  logOut,
};
