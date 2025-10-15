import crypto from "crypto";
import { ENV } from "../../utils/config/envConfig";

const API_KEY_ENC = ENV.API_KEY_ENC;
const API_ENCRYPT_VI_KEY = ENV.API_ENCRYPT_VI_KEY;
async function encryptedDataResponse(data: any) {
    const cipher = crypto.createCipheriv("aes-256-cbc", API_KEY_ENC, API_ENCRYPT_VI_KEY);
    const message = JSON.stringify(data);
    let encryptedData = cipher.update(message, "utf-8", "base64");
    encryptedData += cipher.final("base64");
    const mac = crypto
        .createHmac("sha256", API_KEY_ENC)
        .update(
            Buffer.from(
                Buffer.from(API_ENCRYPT_VI_KEY).toString("base64") + encryptedData,
                "utf-8"
            ).toString()
        )
        .digest("hex");
    return {
        mac: mac,
        value: encryptedData,
    };
}

async function EncryptData(data: any) {
    return encryptedDataResponse(data);
}

export default {
    EncryptedData: EncryptData,
};
