import axios from "axios";
import { StatusCodes } from "http-status-codes";
import { ENV } from "../utils/config/envConfig";
import { throwError } from "../utils/handler/errorHandler";

const formatPhoneForConcept = (mobile: string): string => {
    let cleaned = mobile.trim().replace(/[\s\-\(\)]/g, "");
    if (cleaned.startsWith("+")) cleaned = cleaned.substring(1);
    if (cleaned.startsWith("00")) cleaned = cleaned.substring(2);
    return cleaned;
};

const sendSMS = async (to: string, text: string) => {
    try {
        const apiUrl = ENV.CONCEPT_SMS_API_URL;
        const apiKey = ENV.CONCEPT_SMS_API_KEY;
        const clientId = ENV.CONCEPT_SMS_CLIENT_ID;
        const userName = ENV.CONCEPT_SMS_USERNAME;
        const userPwd = ENV.CONCEPT_SMS_PASSWORD;
        const senderId = ENV.CONCEPT_SMS_SENDER_ID;
        const countryId = ENV.CONCEPT_SMS_COUNTRY_ID || "1";
        console.log({ apiUrl, apiKey, clientId, userName, userPwd, senderId, countryId });
        console.log({ to, text });

        if (!apiUrl || !apiKey || !clientId || !userName || !userPwd || !senderId) {
            console.error("Concept SMS: Missing configuration");
            throw throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
        }

        const message = `Your ${ENV.WEB_NAME || "App"} verification code is ${text}`;

        const response = await axios.post(
            apiUrl,
            {
                basic: {
                    api_key: apiKey,
                    client_id: clientId,
                    user_name: userName,
                    user_pwd: userPwd,
                },
                data: {
                    country_id: countryId,
                    campaign_name: "OTP Verification",
                    sender_id: senderId,
                    message: message,
                    recipients: [
                        { msisdn: formatPhoneForConcept(to) },
                    ],
                },
            },
            {
                headers: { "Content-Type": "application/json" },
                timeout: 15000,
            }
        );
        console.log("Concept SMS sent:", response.data);
        return response.data;
    } catch (error: any) {
        console.log("ERROR", error)
        console.error("Failed to Send SMS via Concept:", error.response?.data || error.message);
        throw throwError("auth.fail_otp_verification", StatusCodes.UNPROCESSABLE_ENTITY);
    }
};

export default {
    sendSMS,
};
