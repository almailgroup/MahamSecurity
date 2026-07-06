import { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger";
import crypto from "crypto";
import { ENV } from "../utils/config/envConfig";

const MASK_FIELDS = ["password", "token", "accessToken", "refreshToken", "authorization"];

const maskSensitiveData = (data: any): any => {
  if (!data || typeof data !== "object") return data;

  const maskedData = Array.isArray(data) ? [...data] : { ...data };
  for (const key in maskedData) {
    if (MASK_FIELDS.includes(key.toLowerCase())) {
      maskedData[key] = "***MASKED***";
    } else if (typeof maskedData[key] === "object") {
      maskedData[key] = maskSensitiveData(maskedData[key]);
    }
  }
  return maskedData;
};

const API_KEY_ENC = ENV.API_KEY_ENC;
const API_ENCRYPT_VI_KEY = ENV.API_ENCRYPT_VI_KEY;
const API_KEY_DEC = ENV.API_KEY_DEC;
const API_DECRYPT_VI_KEY = ENV.API_DECRYPT_VI_KEY;

function decryptRequestValue(encryptedValue: string): any {
  try {
    const decipher = crypto.createDecipheriv("aes-256-cbc", API_KEY_DEC, API_DECRYPT_VI_KEY);
    let decryptedData = decipher.update(encryptedValue, "base64", "utf-8");
    decryptedData += decipher.final("utf-8");
    return JSON.parse(decryptedData);
  } catch (error) {
    return null;
  }
}

function decryptResponseValue(encryptedValue: string): any {
  try {
    const decipher = crypto.createDecipheriv("aes-256-cbc", API_KEY_ENC, API_ENCRYPT_VI_KEY);
    let decryptedData = decipher.update(encryptedValue, "base64", "utf-8");
    decryptedData += decipher.final("utf-8");
    return JSON.parse(decryptedData);
  } catch (error) {
    return null;
  }
}

export const apiLoggerMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const url = req.originalUrl || req.url;

  // Exclude Country List, State, City, and download-salary-slip APIs from being logged to the logger file
  const excludePaths = ["/download-salary-slip", "/list-countries", "/list-states", "/list-cities"];
  const shouldExclude = excludePaths.some(path => url.toLowerCase().includes(path));

  if (shouldExclude) {
    return next();
  }

  const start = Date.now();

  // Extract Request Info
  const rawBody = req.body;
  let isRequestEncrypted = false;
  let reqEncryptedValue: string | null = null;
  let reqDecryptedValue: any = null;

  if (rawBody && typeof rawBody === "object" && rawBody.value) {
    isRequestEncrypted = true;
    reqEncryptedValue = rawBody.value;
  }

  if (isRequestEncrypted && reqEncryptedValue) {
    reqDecryptedValue = decryptRequestValue(reqEncryptedValue);
  } else {
    reqDecryptedValue = rawBody;
  }

  const requestBodyLog = {
    encrypted: isRequestEncrypted ? { value: reqEncryptedValue } : null,
    decrypted: maskSensitiveData(reqDecryptedValue)
  };

  const requestInfo = {
    method: req.method,
    url: req.originalUrl || req.url,
    ip: req.ip || req.socket.remoteAddress,
    headers: req.headers,
    body: requestBodyLog,
    query: req.query,
    params: req.params
  };

  // Override res.send, res.json, res.end to capture response body
  const originalSend = res.send;
  const originalJson = res.json;
  const originalEnd = res.end;
  let responseBody: any;

  res.send = function (body: any): Response {
    responseBody = body;
    return originalSend.call(res, body);
  };

  res.json = function (body: any): Response {
    responseBody = body;
    return originalJson.call(res, body);
  };

  res.end = function (chunk?: any, encoding?: any, cb?: any): Response {
    if (chunk && !responseBody) {
      responseBody = chunk.toString();
    }
    return originalEnd.call(res, chunk, encoding, cb);
  } as any;

  // Log on finish
  res.on("finish", () => {
    const duration = Date.now() - start;

    // Attempt to parse response body if it's a JSON string
    let parsedResponseBody = responseBody;
    if (typeof responseBody === "string") {
      try {
        parsedResponseBody = JSON.parse(responseBody);
      } catch (e) {
        // Not a JSON string, keep as is
      }
    }

    let isResponseEncrypted = false;
    let resEncryptedValue: string | null = null;
    let resDecryptedValue: any = null;

    if (parsedResponseBody && typeof parsedResponseBody === "object" && parsedResponseBody.value) {
      isResponseEncrypted = true;
      resEncryptedValue = parsedResponseBody.value;
    }

    if (isResponseEncrypted && resEncryptedValue) {
      resDecryptedValue = decryptResponseValue(resEncryptedValue);
    } else {
      resDecryptedValue = parsedResponseBody;
    }

    const responseBodyLog = {
      encrypted: isResponseEncrypted ? { value: resEncryptedValue } : null,
      decrypted: maskSensitiveData(resDecryptedValue)
    };

    const responseInfo = {
      statusCode: res.statusCode,
      durationMs: duration,
      data: responseBodyLog,
      error: res.statusCode >= 400 ? (resDecryptedValue?.message || resDecryptedValue?.error || "Error") : null
    };

    const logMeta = {
      request: requestInfo,
      response: responseInfo
    };

    if (res.statusCode >= 500) {
      logger.error(`API Error ${req.method} ${requestInfo.url}`, { meta: logMeta });
    } else if (res.statusCode >= 400) {
      logger.warn(`API Warning ${req.method} ${requestInfo.url}`, { meta: logMeta });
    } else {
      logger.info(`API Success ${req.method} ${requestInfo.url}`, { meta: logMeta });
    }
  });

  next();
};
