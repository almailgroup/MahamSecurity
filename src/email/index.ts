import { tokenVerificationType } from "../utils/enum";
import eventEmitter from "../utils/event";

export const sendMailOtp = async (
  email: string,
  password: string,
  type: number
) => {
  try {
    eventEmitter.emit("send_mail_otp", { email, password, type });
  } catch (err: any) {
    console.log("send mail error : ", err);
  }
};

export const sendEmailOtp = async (
  email: string,
  name: string,
  otp: string,
  userType: number,
  tokenVerificationType: tokenVerificationType
) => {
  try {
    // eventEmitter.emit("send_email_otp", { email, name, otp, userType, tokenVerificationType });
  } catch (err: any) {
    console.log("send mail error : ", err);
  }
};

export const sendEmailAndPwdUser = async (
  email: string,
  password: string,
  name: string,
  cmpName: string,
  type: number
) => {
  try {
    // eventEmitter.emit("send_email_pwd_user", { email, password, name, cmpName, type });
  } catch (err: any) {
    console.log("send mail error : ", err);
  }
};
