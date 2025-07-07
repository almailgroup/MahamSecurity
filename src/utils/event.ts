import { EventEmitter } from "events";
import mailController from "../email/mailController";

const eventEmitter = new EventEmitter();

eventEmitter.on("send_mail_otp", async (data) => {
  try {
    if (data?.email && data?.password && data?.type) {
      await mailController.sendMailOtp(data.email, data.password, data.type);
    } else {
      console.warn("Missing email, otp, or type in send_mail_otp event");
    }
  } catch (err) {
    console.error("Error sending OTP email:", err);
  }
});

export default eventEmitter;
