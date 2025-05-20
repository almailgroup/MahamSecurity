import express, { Express, NextFunction, Request, Response } from 'express'
import { ENV } from './utils/config/envConfig'
import cors from 'cors'
import morgan from 'morgan'
import corsOptions from "./utils/corsOptions";
import path, { join } from "path";
import routes from "./routes"
import { AppString } from './utils/common/AppString';
import errorHandler from './utils/handler/errorHandler';
import i18nextMiddleware from "i18next-http-middleware";
import i18next, { t } from "i18next"
import { initI18n } from './i18n/i18n';
import { createDirectoryIfNotExists } from './utils/common';
import { applySecurityHeaders } from './utils/helmetConfig';
import { initializeCronJobs } from './cronjobs';

initI18n().catch((e) => console.log(e));

export const app: Express = express()
applySecurityHeaders(app);

app.use(i18nextMiddleware.handle(i18next));

// Handling uncaught exceptions and unhandled rejections
process.on("uncaughtException", errorHandler.uncaughtExceptionHandler);
process.on("unhandledRejection", errorHandler.unhandledRejectionHandler);

// Cors Options
app.use(cors(corsOptions))

// Morgan for logging
app.use(morgan("dev"))

// Manage JSON data
app.use(express.json({ limit: "100mb" }))
app.use(express.urlencoded({ extended: true, limit: "100mb" }))

app.set("views", path.join(__dirname, "views"));
app.set('view engine', 'ejs');

createDirectoryIfNotExists(join(__dirname, "../uploads/"));
app.use("/uploads", express.static(join(__dirname, "../uploads/")));

// Initialize cronjobs
// initializeCronJobs();

// handle routes
app.use("/", routes)

// handle errors
app.use((error: any, req: Request, res: Response, next: NextFunction) => {
  errorHandler.errorHandler(error, req, res, next);
})

app.listen(() => {
  console.log(AppString.app_connection_established + ENV.PORT)
})
