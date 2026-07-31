import { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger";

const MASK_FIELDS = ["password", "token", "accessToken", "refreshToken", "authorization"];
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
    if (MASK_FIELDS.includes(key.toLowerCase())) {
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

export const apiLoggerMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();

  // Extract Request Info
  const requestInfo = {
    method: req.method,
    url: req.originalUrl || req.url,
    ip: req.ip || req.socket.remoteAddress,
    headers: req.headers,
    body: maskSensitiveData(req.body),
    query: req.query,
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
    const parsedResponseBody = sanitizeResponseBody(responseBody, contentType);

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
      // logger.info(`API Success ${req.method} ${requestInfo.url}`, { meta: logMeta });
    }
  });

  next();
};
