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

export const sendEmailForgetPwdOtp = async (
  email: string,
  name: string,
  otp: string,
  type: number
) => {
  try {
    // eventEmitter.emit("send_email_forgot_pwd", { email, name, otp, type });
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
