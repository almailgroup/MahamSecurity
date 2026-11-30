// src/routes/company/companyRouter.ts

import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import companyController from "../../controllers/company/companyController";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

// Define route configurations
const companyRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/create-company",
    handler: companyController.createCompany,
    validation: validation("companyValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_add"] }),
    ],
  },
  {
    method: "get",
    path: "/get-company",
    handler: companyController.getAllCompany,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list"] }),
    ],
  },
  {
    method: "put",
    path: "/update-company",
    handler: companyController.updateCompany,
    validation: validation("updatedcompanyValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_update"] }),
    ],
  },
  {
    method: "delete",
    path: "/delete-company",
    handler: companyController.deleteCompany,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_delete"] }),
    ],
  },
  {
    method: "patch",
    path: "/update-status",
    handler: companyController.updateCompanyStatus,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY]),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_update"] }),
    ],
  },
  {
    method: "post",
    path: "/create-general-settings",
    handler: companyController.createGeneralSetting,
    validation: validation("generalSettingValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE])],
  },
  {
    method: "post",
    path: "/create-company-settings",
    handler: companyController.createCompanySettigs,
    validation: validation("companySettingsValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["company_setting_view", "company_setting_update"] }),
    ],
  },
  {
    method: "get",
    path: "/get-company-settings",
    handler: companyController.getCompanySettings,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["company_setting_view"] }),
    ],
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
    handler: companyController.getDateFormats,
  },
];

// Apply routes using custom route handler
const router = Router();
export default apiRouteHandler(companyRoutesArray, router, false);
