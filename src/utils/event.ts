import { EventEmitter } from "events";
import mailController from "../email/mailController";
import { UserType } from "./enum";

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

export default eventEmitter;