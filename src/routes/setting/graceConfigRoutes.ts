import { Router } from "express";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import graceConfigController from "../../controllers/setting/graceConfigController";

const graceConfigRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/",
    handler: graceConfigController.getGraceConfigs,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["common_setting_view"] }),
    ],
  },
  {
    method: "get",
    path: "/baseline",
    handler: graceConfigController.getCompanyGraceBaseline,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["common_setting_view"] }),
    ],
  },
  {
    method: "post",
    path: "/",
    handler: graceConfigController.createGraceConfig,
    validation: validation("createGraceConfigValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_view", "common_setting_update"],
      }),
    ],
  },
  {
    method: "put",
    path: "/:id",
    handler: graceConfigController.updateGraceConfig,
    validation: validation("updateGraceConfigValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_view", "common_setting_update"],
      }),
    ],
  },
  {
    method: "delete",
    path: "/:id",
    handler: graceConfigController.deleteGraceConfig,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["common_setting_view", "common_setting_update"],
      }),
    ],
  },
  {
    method: "get",
    path: "/resolve/:guardId",
    handler: graceConfigController.previewGraceConfig,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["common_setting_view"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(graceConfigRoutesArray, router, false);
