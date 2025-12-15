import { tokenVerificationType } from "../utils/enum";
import eventEmitter from "../utils/event";
import { SendPayslip } from "./mailController";

export const sendEmailOtp = async (
  email: string,
  name: string,
  otp: string,
  userType: number,
  tokenVerificationType: tokenVerificationType,
  cmpEmail?: string,
  cmpName?: string
) => {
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
