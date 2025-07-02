import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import dashboardController, { getDashboard } from "../../controllers/dashboard/dashboardController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const dashboardRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/get-dashboard",
    handler: dashboardController.getDashboard,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.SITES]),
      // checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_dashboard"], [UserType.SUPERVISOR]: ["company_dashboard"] })
    ]
  }
];

const router = Router();
export default apiRouteHandler(dashboardRoutesArray, router, false);
