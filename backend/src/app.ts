import express, { Express, NextFunction, Request, Response } from "express";
import { ENV } from "./utils/config/envConfig";
import cors from "cors";
import morgan from "morgan";
import corsOptions from "./utils/corsOptions";
import path, { join } from "path";
import routes from "./routes"
import errorHandler from './utils/handler/errorHandler';
import i18nextMiddleware from "i18next-http-middleware";
import i18next, { t } from "i18next";
import { initI18n } from "./i18n/i18n";
import { createDirectoryIfNotExists } from "./utils/common";
import { applySecurityHeaders } from "./utils/helmetConfig";
import { apiLoggerMiddleware } from "./middlewares/apiLoggerMiddleware";
import mongoose from "mongoose";
import redisClient from "./utils/helper/redisHelper";
import { trustProxySetting } from "./utils/config/hostingOptions";

initI18n().catch((e) => console.log(e));

export const app: Express = express();
applySecurityHeaders(app);

// Behind a hosting service's load balancer, so req.ip is the visitor's address (TRUST_PROXY).
const trustProxy = trustProxySetting(process.env);
if (trustProxy !== undefined) app.set("trust proxy", trustProxy);

// Health check for the hosting service. It answers before logging, translation and encryption,
// so frequent checks don't fill the logs, and it reveals nothing beyond the connection states.
// 200 once the database and Redis are both connected, 503 until then.
app.get(["/health", "/api/health"], (_req: Request, res: Response) => {
  const database = mongoose.connection.readyState === 1;
  const redis = redisClient.status === "ready";
  // The release the deploy script started (backend/deploy/remote-deploy.sh), so it can tell
  // that the new release answers and not an older process still holding the port.
  if (process.env.MAHAM_RELEASE_ID) res.set("X-Maham-Release", process.env.MAHAM_RELEASE_ID);
  res
    .status(database && redis ? 200 : 503)
    .type("text/plain")
    .set("Cache-Control", "no-store")
    .send(`database: ${database ? "connected" : "not connected"}\nredis: ${redis ? "connected" : "not connected"}\n`);
});

app.use(i18nextMiddleware.handle(i18next));

// Handling uncaught exceptions and unhandled rejections
process.on("uncaughtException", errorHandler.uncaughtExceptionHandler);
process.on("unhandledRejection", errorHandler.unhandledRejectionHandler);

// Cors Options
app.use(cors(corsOptions));

// Morgan for logging
app.use(morgan("dev"));

// Manage JSON data
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

// API Request & Response Logger Middleware
app.use(apiLoggerMiddleware);

app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

createDirectoryIfNotExists(join(__dirname, "../uploads/"));
app.use("/uploads", express.static(join(__dirname, "../uploads/")));

// handle routes. The live site's web server removes "/api" before passing requests on
// (https://maham.solutions/api/user/... arrives as /user/...). A host that passes the full path,
// or a direct test link, keeps it, so both forms work.
app.use("/api", routes);
app.use("/", routes);

// handle errors
app.use((error: any, req: Request, res: Response, next: NextFunction) => {
  errorHandler.errorHandler(error, req, res, next);
});

app.listen(() => {
  const msg = t("app.connection_established", { port: ENV.PORT });
  console.log("redis connection test...........");
  console.log(msg);
});
