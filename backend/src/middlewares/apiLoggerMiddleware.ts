import { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger";

// A field is masked when its lower-case name contains one of these words, so "accessToken",
// "refreshToken", "pushToken", "newPassword", "google2faSecret" and "x-api-key" are all covered.
// (The old list was compared in lower case against camel-case names, so tokens were logged.)
const MASK_FIELD_PARTS = ["password", "token", "secret", "authorization", "cookie", "api-key", "apikey"];
const MASK_FIELD_NAMES = ["otp", "pin", "mac"];
const isSensitiveKey = (key: string): boolean => {
  const name = key.toLowerCase();
  return MASK_FIELD_NAMES.includes(name) || MASK_FIELD_PARTS.some((part) => name.includes(part));
};
const MAX_LOG_STRING_LENGTH = 2000;

const isBinaryBody = (body: any): boolean => {
  if (Buffer.isBuffer(body)) return true;
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) return true;
  return false;
};

const summarizeBinaryBody = (body: any) => {
  if (Buffer.isBuffer(body)) {
    return { type: "Buffer", byteLength: body.length };
  }
  if (body instanceof ArrayBuffer) {
    return { type: "ArrayBuffer", byteLength: body.byteLength };
  }
  if (ArrayBuffer.isView(body)) {
    return {
      type: body.constructor?.name || "TypedArray",
      byteLength: body.byteLength,
    };
  }
  return { type: "binary", byteLength: 0 };
};

const isBinaryContentType = (contentType?: string): boolean => {
  if (!contentType) return false;
  const type = contentType.toLowerCase();
  return (
    type.includes("application/pdf") ||
    type.includes("application/octet-stream") ||
    type.includes("spreadsheetml") ||
    type.includes("ms-excel") ||
    type.includes("application/zip") ||
    type.includes("image/") ||
    type.includes("multipart/")
  );
};

const maskSensitiveData = (data: any): any => {
  if (!data || typeof data !== "object") return data;
  if (isBinaryBody(data)) return summarizeBinaryBody(data);

  const maskedData = Array.isArray(data) ? [...data] : { ...data };
  for (const key in maskedData) {
    if (isSensitiveKey(key)) {
      maskedData[key] = "***MASKED***";
    } else if (typeof maskedData[key] === "object") {
      maskedData[key] = maskSensitiveData(maskedData[key]);
    }
  }
  return maskedData;
};

const sanitizeResponseBody = (body: any, contentType?: string) => {
  if (body == null) return body;
  if (isBinaryBody(body)) {
    return summarizeBinaryBody(body);
  }
  if (isBinaryContentType(contentType)) {
    return {
      type: "binary",
      contentType,
      byteLength: typeof body === "string" ? Buffer.byteLength(body) : undefined,
    };
  }

  if (typeof body === "string") {
    try {
      return maskSensitiveData(JSON.parse(body));
    } catch {
      if (body.length > MAX_LOG_STRING_LENGTH) {
        return `${body.slice(0, MAX_LOG_STRING_LENGTH)}...[truncated ${body.length} chars]`;
      }
      return body;
    }
  }

  return maskSensitiveData(body);
};

// Sign-in addresses hand out tokens and the authenticator secret. Their bodies are encrypted with
// keys that ship inside the apps, so masking field names is not enough: never log those bodies.
const NOT_LOGGED = "***NOT LOGGED (sign-in data)***";
const isSignInRoute = (url: string): boolean =>
  /\/user\/auth\//.test(url) || /\/user\/change-credential\b/.test(url);

export const apiLoggerMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const skipBodies = isSignInRoute(req.originalUrl || req.url);

  // Extract Request Info
  const requestInfo = {
    method: req.method,
    // Path only: the query is logged separately, masked.
    url: (req.originalUrl || req.url).split("?")[0],
    ip: req.ip || req.socket.remoteAddress,
    headers: maskSensitiveData(req.headers),
    body: skipBodies ? NOT_LOGGED : maskSensitiveData(req.body),
    query: maskSensitiveData(req.query),
    params: req.params,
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
    if (chunk && responseBody == null) {
      responseBody = chunk;
    }
    return originalEnd.call(res, chunk, encoding, cb);
  } as any;

  // Log on finish
  res.on("finish", () => {
    const duration = Date.now() - start;
    const contentType = res.getHeader("content-type")?.toString();
    const parsedResponseBody = skipBodies ? NOT_LOGGED : sanitizeResponseBody(responseBody, contentType);

    const responseInfo = {
      statusCode: res.statusCode,
      durationMs: duration,
      data: parsedResponseBody,
      error:
        res.statusCode >= 400
          ? (parsedResponseBody as any)?.message ||
            (parsedResponseBody as any)?.error ||
            "Error"
          : null,
    };

    const logMeta = {
      request: requestInfo,
      response: responseInfo,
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
