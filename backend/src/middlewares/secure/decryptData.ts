import { NextFunction, Request, Response } from "express";
import { ENV } from "../../utils/config/envConfig";
import crypto from "crypto";
import { throwError } from "../../utils/handler/errorHandler";
import { config } from "dotenv";
config();
const API_KEY_DEC = ENV.API_KEY_DEC;
const API_DECRYPT_VI_KEY = ENV.API_DECRYPT_VI_KEY;
async function DecryptedDataResponse(req: Request, res: Response, next: NextFunction) {
    try {
        const decipher = crypto.createDecipheriv("aes-256-cbc", API_KEY_DEC, API_DECRYPT_VI_KEY);
        if (Object.keys(req.body ?? {})?.length > 0) {
            if (req.body.value && req.body.value !== "") {
                let encryptedData = req.body.value;
                let decryptedData = decipher.update(encryptedData, "base64", "utf-8");
                decryptedData += decipher.final("utf-8");
                req.body = JSON.parse(decryptedData);
                next();
            } else {
                next(throwError("ENCRYPT_DATA_IS_REQUIRED", 400));
            }
        } else {
            next();
        }
    } catch (error: any) {
        next(error);
    }
}

async function DecryptData(req: Request, res: Response, next: NextFunction) {
    if (req.method === "GET") return next();
    if (req.headers.env && req.headers.env === "test") {
        next();
    } else {
        if (["PUT", "DELETE"].includes(req.method) && req.body && JSON.stringify(req.body) === "{}") {
            next();
        } else {
            return DecryptedDataResponse(req, res, next);
        }
    }
}

export default {
    DecryptedData: DecryptData,
};
