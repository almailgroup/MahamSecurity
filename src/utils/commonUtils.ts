import { compareSync, genSaltSync, hashSync } from "bcrypt";
import { sign, verify } from "jsonwebtoken";
import { z } from "zod";
import { ENV } from "./envConfig";
import notification from "./firebaseConfig";
import { throwError } from "./common";
import { AppString } from "./common/AppString";
import { UserActivities } from "../models/userActivitiesModel";
import redisClient from "./redisHelper";

// function for check env
export async function verifyEnv() {
  const envSchema = z.object({
    PORT: z.string().transform(Number),
    NODE_ENV: z.string(),
    DATABASE_URL: z.string().url(),

    JWT_ACCESS_SECRET: z.string().min(10),
    JWT_ACCESS_TIME: z.string(),
    JWT_REFRESH_SECRET: z.string().min(10),
    JWT_REFRESH_TIME: z.string(),

    REDIS_PORT: z.string().transform(Number),
    REDIS_HOST: z.string(),

    API_KEY_ENC: z.string(),
    API_KEY_DEC: z.string(),
    API_ENCRYPT_VI_KEY: z.string(),
    API_DECRYPT_VI_KEY: z.string(),

    MAIL_URL: z.string(),
    MAIL_TOKEN: z.string(),
  });

  const parsedEnv = envSchema.safeParse(process.env);

  if (!parsedEnv.success) {
    console.error("❌ Invalid environment variables");
    process.exit(1);
  }
}

function generateRandomOTP(length: number = 4) {
  return Math.floor(1000 + Math.random() * 9000);
}

export function sendOtp(mobile: string): string {
  // Apply Otp logic
  return "1111";
}

export const bcryptPassword = function (password: string): string {
  const salt = genSaltSync(10);
  return hashSync(password, salt);
};

export const comparePassword = function (
  plainPass: string,
  hashPwd: string
): boolean {
  return compareSync(plainPass, hashPwd);
};

export function generateUniqueToken(serviceType?: number): string {
  const datePart = Date.now().toString(36); // Convert current timestamp to base 36
  const randomPart = Math.random().toString(36).substring(2, 8); // Random string with 6 characters
  return serviceType
    ? `${datePart}-${randomPart}-${serviceType}`
    : `${datePart}-${randomPart}`;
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
    let dataString = JSON.stringify({ data, otp, type, verifyType });
    // let time = 86400 it will 24 hours × 60 minutes × 60 seconds = 86,400 seconds
    let time = 10 * 60;
    await redisClient.set(token, dataString, "EX", time as number);
  }
  return token ?? null;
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
      return throwError(AppString.token_expired, 422);
    return decoded;
  } catch (error: any) {
    return throwError(error.message, error?.statusCode);
  }
}

// export function checkValidPhoneNumber(phoneNum: string) {
//   const phoneCheck = phone(phoneNum);
//   if (phoneCheck.isValid === false) {
//     return false;
//   } else {
//     return true;
//   }
// }

export async function subscribeNotificationTopic(
  notificationTokens: any,
  topicName: any
): Promise<void> {
  const topic = topicName.toString();
  const registration_tokens = notificationTokens;
  try {
    const response = await notification
      .messaging()
      .subscribeToTopic(registration_tokens, topic);
  } catch (error) {
    console.error("Error subscribing to topic:", error);
  }
}

export async function createUserActivity(
  userId: any,
  title: string,
  description: string
) {
  try {
    await UserActivities.create({
      userId,
      title,
      description,
    });
    return true;
  } catch (error) {
    return false;
  }
}

// export async function unsubscribeNotificationTopic(
//   notificationTokens: any,
//   topicName: any
// ): Promise<void> {
//   const topic = topicName.toString();
//   const registration_tokens = notificationTokens;
//   try {
//     const response = await notification
//       .messaging()
//       .unsubscribeFromTopic(registration_tokens, topic);
//   } catch (error) {
//     console.error("Error unsubscribing from topic:", error);
//   }
// }

// export async function userWalletSumSub(
//   type: number,
//   price: any,
//   userId: any,
//   userType: number
// ) {
//   try {
//     // Type ->  1=sum + , 2=subtraction -
//     let wallet;
//     if (userType == 1) {
//       //patient
//       wallet = await Patient.findOne({
//         _id: userId,
//       });
//     } else if (userType == 2) {
//       wallet = await Doctor.findOne({
//         _id: userId,
//       });
//     } else if (userType == 3) {
//       wallet = await Admin.findOne({
//         _id: userId,
//         hasSubAdmin: 0  // super_admin
//       })
//     }

//     const totalPrice = Number(price).toFixed(2);
//     const available_balance: number = wallet.walletBalance;
//     let final_balance: number = 0;
//     if (type === 1) {
//       final_balance = available_balance + Number(totalPrice);
//     } else {
//       if (available_balance < 0 || available_balance < Number(totalPrice)) {
//         return throwError("Insufficient wallet balance", 400);
//       }
//       final_balance = available_balance - Number(totalPrice);
//     }

//     wallet.walletBalance = Number(final_balance.toFixed(2));

//     await wallet.save();
//     return true;
//   } catch (error) {
//     console.log("err in wallet", error);
//     return throwError("Insufficient wallet balance", 400);
//   }
// }

// export const checkPermission = (permissionNames: string[] = []) => {
//   return async (req: Request, res: Response, next: NextFunction) => {
//     try {
//       const adminId = req.user?._id;
//       const admin = await Admin.findById(adminId);

//       if (admin.hasSubAdmin === 0) {
//         return next(); // Super Admin bypasses permission check
//       }

//       const role = await Role.findById(admin.roleId);

//       if (!role) {
//         return res.status(403).json({ error: "Not assign role." });
//       }

//       const hasPermission = await Permission.exists({
//         _id: { $in: role.permissionIds },
//         permissionName: { $in: permissionNames },
//       });

//       if (!hasPermission) {
//         return res.status(403).json({ error: AppString.permission_denied });
//       }

//       next(); // Proceed to the next middleware
//     } catch (error) {
//       console.error("Permission check error:", error);
//       return res.status(500).json({ error: "Internal Server Error: Permission check failed." });
//     }
//   };
// };
