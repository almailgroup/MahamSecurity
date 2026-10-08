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

const companyManageUsers = [UserType.COMPANY, UserType.COMPANY_ROLE];
const activeListUsers = [
  UserType.COMPANY,
  UserType.COMPANY_ROLE,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
];

const penaltyOptionRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/",
    handler: createPenaltyOption,
    validation: validation("createPenaltyOptionValidator"),
    middleware: [
      JwtAuth(companyManageUsers),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["penalty_option_add"] }),
    ],
  },
  {
    method: "get",
    path: "/",
    handler: getPenaltyOptions,
    middleware: [
      JwtAuth(companyManageUsers),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["penalty_option_list"] }),
    ],
  },
  {
    method: "get",
    path: "/active",
    handler: getActivePenaltyOptions,
    middleware: [JwtAuth(activeListUsers)],
  },
  {
    method: "put",
    path: "/",
    handler: updatePenaltyOption,
    validation: validation("updatePenaltyOptionValidator"),
    middleware: [
      JwtAuth(companyManageUsers),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["penalty_option_update"] }),
    ],
  },
  {
    method: "patch",
    path: "/status",
    handler: togglePenaltyOptionStatus,
    middleware: [
      JwtAuth(companyManageUsers),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["penalty_option_update"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(penaltyOptionRoutesArray, router, false);
