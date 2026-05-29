import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import path from "path";
import fs from "fs";
import { createDirectoryIfNotExists } from "./common";

// Ensure logs directory exists
const logDirectory = path.join(process.cwd(), "logs");
createDirectoryIfNotExists(logDirectory);

const logFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.printf((info) => {
    let logMsg = `${info.timestamp} [${info.level.toUpperCase()}]: ${info.message}`;
    if (info.meta && Object.keys(info.meta).length > 0) {
      logMsg += `\n${JSON.stringify(info.meta, null, 2)}`;
    }
    return logMsg;
  })
);

export const logger = winston.createLogger({
  level: "info",
  format: logFormat,
  transports: [
    new DailyRotateFile({
      dirname: logDirectory,
      filename: "application-%DATE%.log",
      datePattern: "YYYY-MM-DD",
      zippedArchive: true,
      maxSize: "20m",
      maxFiles: "14d", // keep logs for 14 days
    }),
    // We can also log to console in dev mode
    new winston.transports.Console({
      format: winston.format.combine(winston.format.colorize(), logFormat),
    }),
  ],
});
