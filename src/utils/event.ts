import { EventEmitter } from "events";
import mailController from "../email/mailController";
const eventEmitter = new EventEmitter();

eventEmitter.on("send_mail_otp", (data) => {
  mailController.sendMailOtp(data?.email, data?.otp, data?.type);
});

export default eventEmitter;
