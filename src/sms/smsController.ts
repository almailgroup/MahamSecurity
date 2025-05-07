import { ENV } from "../utils/config/envConfig";
import { throwError } from "../utils/common";
import { AppString } from "../utils/common/AppString";

// const accountSid = ENV.TWILIO_ACCOUNT_SID;
// const authToken = ENV.TWILIO_AUTH_TOKEN;
// const verifyServiceSid = ENV.TWILIO_VERIFY_SERVICE_SID;
// const client = twilio(accountSid, authToken);

const sendSMS = async (to: string, text: string) => {
  // try {
  //   const verification = await client.verify.v2.services(verifyServiceSid)
  //     .verifications.create({
  //       channel: "sms",
  //       to: to,
  //     });
  //   return verification.sid;
  // } catch (error: any) {
  //   console.error("Failed to Send SMS:", error.response?.data || error.message);
  //   return throwError(AppString.something_went_wrong("Sent OTP!"), 422);
  // }
};

export default {
  sendSMS,
};
