// src/routes/company/companyRouter.ts

import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import {
  createCompany,
  deleteCompany,
  getAllCompany,
  updateCompany,
  getGeneralSettings,
  updateGeneralSettings,
  createGeneralSettings,
  getCompanySettings,
  createcompanySettings,
  updateCompanySettings,
  getTimezones,
  getTimeFormats,
  getDateFormats,
} from "../../controllers/company/companyController";
import { validation } from "../../utils/validations/validateRequest";
import multer from "multer";
import { commonFileStorage, fileFilter } from "../../utils/common";

// Configure multer for file uploads (e.g., general settings logos)
const upload = multer({
  storage: commonFileStorage("./uploads"),
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 3, // Max 3 files
  },
});

// Define route configurations
const companyRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/create-company",
    handler: createCompany,
    validation: validation("companyValidator"),
  },
  {
    method: "get",
    path: "/get-company",
    handler: getAllCompany,
  },
  {
    method: "put",
    path: "/update-company",
    handler: updateCompany,
    validation: validation("companyUpdateValidator"),
  },
  {
    method: "delete",
    path: "/delete-company",
    handler: deleteCompany,
  },
  {
    method: "get",
    path: "/get-general-settings",
    handler: getGeneralSettings,
  },
  {
    method: "put",
    path: "/update-general-settings",
    handler: updateGeneralSettings,
    middleware: [
      upload.fields([
        { name: "logo", maxCount: 1 },
        { name: "lightLogo", maxCount: 1 },
        { name: "favicon", maxCount: 1 },
      ]),
    ],
  },
  {
    method: "post",
    path: "/create-general-settings",
    handler: createGeneralSettings,
    middleware: [
      upload.fields([
        { name: "logo", maxCount: 1 },
        { name: "lightLogo", maxCount: 1 },
        { name: "favicon", maxCount: 1 },
      ]),
    ],
  },
  {
    method: "post",
    path: "/create-company-settings",
    handler: createcompanySettings,
  },
  {
    method: "get",
    path:"/get-company-settings",
    handler:getCompanySettings
  },
  {
    method: "put",
    path: "/update-company-settings",
    handler: updateCompanySettings,
  },
  {
    method: "get",
    path: "/get-time-zone",
    handler: getTimezones,
  },
  {
    method: "get",
    path: "/get-time-format",
    handler: getTimeFormats,
  },
  {
    method: "get",
    path:"/get-date-format",
    handler:getDateFormats
  },
];


// Apply routes using custom route handler
const router = Router();
export default apiRouteHandler(companyRoutesArray, router, true);
