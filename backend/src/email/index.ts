import { tokenVerificationType } from "../utils/enum";
import eventEmitter from "../utils/event";
import { ENV } from "../utils/config/envConfig";
import { SendCustomEmail, SendPayslip } from "./mailController";
import { allowOrSkipEmail } from "./recipientGuard";

const shouldSendEmail = (): boolean => ["production", "staging"].includes(ENV.NODE_ENV ?? "");

export const sendEmailOtp = async (
  email: string,
  name: string,
  otp: string,
  userType: number,
  tokenVerificationType: tokenVerificationType,
  cmpEmail?: string,
  cmpName?: string
) => {
  if (!shouldSendEmail() || !allowOrSkipEmail(email, "sign-in code")) return;

  try {
    eventEmitter.emit("send_email_otp", {
      email,
      name,
      otp,
      userType,
      tokenVerificationType,
      cmpEmail,
      cmpName,
    });
  } catch (err: any) {
    console.log("send mail error : ", err);
  }
};

export const sendPayslip = async (data: SendPayslip) => {
  if (!shouldSendEmail() || !allowOrSkipEmail(data.to ?? data.email, "payslip")) return;

  try {
    eventEmitter.emit("send_payslip", data);
  } catch (err: any) {
    console.log("send mail error : ", err);
  }
};

export const sendEmailAndPwdUser = async (
  email: string,
  password: string,
  name: string,
  cmpName: string,
  cmpEmail: string,
  userType: number
) => {
  if (!shouldSendEmail() || !allowOrSkipEmail(email, "new account")) return;

  try {
    eventEmitter.emit("send_email_pwd_user", {
      email,
      password,
      name,
      cmpName,
      cmpEmail,
      userType,
    });
  } catch (err: any) {
    console.log("send mail error : ", err);
  }
};

export const sendCustomEmail = async (data: SendCustomEmail) => {
  if (!shouldSendEmail() || !allowOrSkipEmail(data.to, "email")) return;

  try {
    eventEmitter.emit("send_custom_email", data);
  } catch (err: any) {
    console.log("send custom mail error : ", err);
  }
};
