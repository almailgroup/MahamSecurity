import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import path from "path";
import { createDirectoryIfNotExists } from "./common";
import { ENV } from "./config/envConfig";

const logFormat = winston.format.combine(
  winston.format.errors({ stack: true }),
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.printf((info) => {
    let logMsg = `${info.timestamp} [${info.level.toUpperCase()}]: ${info.message}`;
    if (info.stack) {
      logMsg += `\n${info.stack}`;
    }
    if (info.meta && Object.keys(info.meta).length > 0) {
      logMsg += `\n${JSON.stringify(info.meta, null, 2)}`;
    }
    return logMsg;
  })
);

const isProductionOrStaging = ENV.NODE_ENV === "production" || ENV.NODE_ENV === "staging";

const transports: winston.transport[] = [
  new winston.transports.Console({
    format: winston.format.combine(winston.format.colorize(), logFormat),
  }),
];

if (isProductionOrStaging) {
  const logDirectory = path.join(process.cwd(), "logs");
  createDirectoryIfNotExists(logDirectory);

  transports.push(
    new DailyRotateFile({
      dirname: logDirectory,
      filename: "application-%DATE%.log",
      datePattern: "YYYY-MM-DD",
      zippedArchive: true,
      maxSize: "20m",
      maxFiles: "14d", // keep logs for 14 days
    })
  );
}

export const logger = winston.createLogger({
  level: "info",
  format: logFormat,
  transports,
});
