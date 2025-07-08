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
