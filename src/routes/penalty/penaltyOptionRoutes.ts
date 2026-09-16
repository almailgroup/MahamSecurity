import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import {
  createPenaltyOption,
  getActivePenaltyOptions,
  getPenaltyOptions,
  togglePenaltyOptionStatus,
  updatePenaltyOption,
} from "../../controllers/penalty/penaltyOptionController";

const adminUsers = [UserType.ADMIN, UserType.SUB_ADMIN];
const companyUsers = [UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES];

const penaltyOptionRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/",
    handler: createPenaltyOption,
    validation: validation("createPenaltyOptionValidator"),
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_penalty_option_add"] }),
    ],
  },
  {
    method: "get",
    path: "/",
    handler: getPenaltyOptions,
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_penalty_option_list"] }),
    ],
  },
  {
    method: "get",
    path: "/active",
    handler: getActivePenaltyOptions,
    middleware: [JwtAuth(companyUsers)],
  },
  {
    method: "put",
    path: "/",
    handler: updatePenaltyOption,
    validation: validation("updatePenaltyOptionValidator"),
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_penalty_option_update"] }),
    ],
  },
  {
    method: "patch",
    path: "/status",
    handler: togglePenaltyOptionStatus,
    middleware: [
      JwtAuth(adminUsers),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_penalty_option_update"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(penaltyOptionRoutesArray, router, false);
