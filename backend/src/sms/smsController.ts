import twilio, { Twilio } from "twilio";
import { StatusCodes } from "http-status-codes";
import phone from "phone";
import { ENV } from "../utils/config/envConfig";
import { throwError } from "../utils/handler/errorHandler";
import conceptSmsController from "./conceptSmsController";

const smsClient = (ENV.SMS_CLIENT || "twilio").toLowerCase();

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

const sendViaTwilio = async (to: string, text: string) => {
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
};

/** "•••• 1234", for log lines: the last 4 digits only. */
const maskPhone = (value: string) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length > 4 ? `•••• ${digits.slice(-4)}` : "••••";
};

const sendSMS = async (to: string, text: string) => {
  try {
    switch (smsClient) {
      case "concept":
        console.log(`Sending SMS via Concept to ${maskPhone(to)}`); // never the text: it holds sign-in codes
        return await conceptSmsController.sendSMS(to, text);

      case "twilio":
      default:
        console.log(`Sending SMS via Twilio to ${maskPhone(to)}`); // never the text: it holds sign-in codes
        return await sendViaTwilio(to, text);
    }
  } catch (error: any) {
    console.error("Failed to Send SMS:", error.response?.data || error.message);
    throw throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
  }
};

export default {
  sendSMS,
};
