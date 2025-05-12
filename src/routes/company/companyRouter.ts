// src/routes/company/companyRouter.ts

import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import multer from "multer";
import { commonFileStorage, fileFilter } from "../../utils/common";
import companyController from "../../controllers/company/companyController";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";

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
    handler: companyController.createCompany,
    validation: validation("companyValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
    ],
  },
  {
    method: "get",
    path: "/get-company",
    handler: companyController.getAllCompany,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]),
    ],
  },
  {
    method: "put",
    path: "/update-company",
    handler: companyController.updateCompany,
    middleware: [
       JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]),
    ],
  },
  {
    method: "delete",
    path: "/delete-company",
    handler: companyController.deleteCompany,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]),
    ],
  },
  {
    method: "post",
    path: "/create-general-settings",
    handler: companyController.createGeneralSetting,
    middleware: [
      JwtAuth([  UserType.COMPANY,UserType.SUPERVISOR]),
    ],
  },
  {
    method: "get",
    path: "/get-general-settings",
    handler: companyController.getGeneralSetting,
    middleware: [
      JwtAuth([  UserType.COMPANY,UserType.SUPERVISOR]),
    ],
  },
  // {
  //   method: "get",
  //   path: "/get-general-settings",
  //   handler: companyController.getGeneralSettings,
  // },
  // {
  //   method: "put",
  //   path: "/update-general-settings",
  //   handler: companyController.updateGeneralSettings,
  //   validation: validation("updateGeneralSettingsValidator"),
  // },
  // {
  //   method: "post",
  //   path: "/create-general-settings",
  //   handler: companyController.createGeneralSettings,
  //   validation: validation("generalSettingsValidator"),

  //   middleware: [
  //     upload.fields([
  //       { name: "logo", maxCount: 1 },
  //       { name: "lightLogo", maxCount: 1 },
  //       { name: "favicon", maxCount: 1 },
  //     ]),
  //   ],
  // },
  {
    method: "post",
    path: "/create-company-settings",
    handler: companyController.createcompanySettings,
    validation: validation("companySettingsValidator"),
  },
  {
    method: "get",
    path: "/get-company-settings",
    handler: companyController.getCompanySettings,
    validation: validation("getCompanySettingsValidator"),
  },
  {
    method: "put",
    path: "/update-company-settings",
    handler: companyController.updateCompanySettings,
    validation: validation("updateCompanySettingsValidator"),
  },
  {
    method: "get",
    path: "/get-time-zone",
    handler: companyController.getTimezones,
  },
  {
    method: "get",
    path: "/get-time-format",
    handler: companyController.getTimeFormats,
  },
  {
    method: "get",
    path: "/get-date-format",
    handler: companyController.getDateFormats
  },
];


// Apply routes using custom route handler
const router = Router();
export default apiRouteHandler(companyRoutesArray, router, true);
