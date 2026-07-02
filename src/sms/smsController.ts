import twilio, { Twilio } from "twilio";
import { StatusCodes } from "http-status-codes";
import phone from "phone";
import { ENV } from "../utils/config/envConfig";
import { throwError } from "../utils/handler/errorHandler";

let client: Twilio | null = null;

const getTwilioClient = (): Twilio => {
  if (client) return client;

  const accountSid = ENV.TWILIO_ACCOUNT_SID;
  const authToken = ENV.TWILIO_AUTH_TOKEN;

  if (!accountSid?.startsWith("AC") || !authToken) {
    throw throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
  }

  client = twilio(accountSid, authToken);
  return client;
};

const formatPhoneForTwilio = (mobile: string): string => {
  const trimmed = mobile.trim();
  const phoneCheck = phone(trimmed, { validateMobilePrefix: false });
  if (phoneCheck.isValid && phoneCheck.phoneNumber) {
    return phoneCheck.phoneNumber;
  }
  return trimmed.startsWith("+") ? trimmed : `+${trimmed}`;
};

const sendSMS = async (to: string, text: string) => {
  try {
    const fromNumber = ENV.TWILIO_PHONE_NUMBER;
    if (!fromNumber) {
      throw throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
    }

    const message = await getTwilioClient().messages.create({
      from: fromNumber,
      to: formatPhoneForTwilio(to),
      body: `Your ${ENV.WEB_NAME || "App"} verification code is ${text}`,
    });
    return message.sid;
  } catch (error: any) {
    console.error("Failed to Send SMS:", error.response?.data || error.message);
    throw throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
  }
};

export default {
  sendSMS,
};
