import { EventEmitter } from "events";
import mailController from "../email/mailController";
import { tokenVerificationType, UserType } from "./enum";

const eventEmitter = new EventEmitter();

interface SendMailOtpData {
  email: string;
  password: string;
  type: UserType;
}

eventEmitter.on("send_mail_otp", async (data: SendMailOtpData) => {
  try {
    if (data?.email && data?.password && data?.type !== undefined) {
      const userTypeKey = UserType[data.type];
      await mailController.sendMailOtp(
        data.email,
        data.password,
        userTypeKey as keyof typeof UserType
      );
    } else {
      console.warn("Missing email, password, or type in send_mail_otp event");
    }
  } catch (err) {
    console.error(`Error sending OTP email for ${data?.email}:`, err);
  }
});

interface SendEmailForgotPwd {
  email: string;
  name: string;
  otp: string;
  userType: number;
  tokenVerificationType: tokenVerificationType
}

eventEmitter.on("send_email_otp", async (data: SendEmailForgotPwd) => {
  try {
    if (data?.email && data?.otp) {
      await mailController.sendEmailOtp(
        data.email,
        data.name,
        data.otp,
        data.userType,
        data.tokenVerificationType
      );
    } else {
      console.warn("Missing email, password, or type in send_email_otp event");
    }
  } catch (err) {
    console.error(`Error sending OTP email for ${data?.email}:`, err);
  }
});

interface SendEmailPwdUserData {
  email: string;
  password: string;
  name: string;
  cmpName: string;
  type: number;
}

eventEmitter.on("send_email_pwd_user", async (data: SendEmailPwdUserData) => {
  try {
    if (data?.email && data?.password && data?.type !== undefined) {
      await mailController.sendEmailPwdUsers(
        data.email,
        data.password,
        data.name,
        data.cmpName,
        data.type
      );
    } else {
      console.warn("Missing email, password, or type in send_email_pwd_user event");
    }
  } catch (err) {
    console.error(`Error sending OTP email for ${data?.email}:`, err);
  }
});

export default eventEmitter;