import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import dashboardController, { getDashboard } from "../../controllers/dashboard/dashboardController";

const dashboardRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/get-dashboard",
    handler: dashboardController.getDashboard,
    middleware: [JwtAuth([UserType.ADMIN,UserType.SUB_ADMIN,UserType.SUPERVISOR, UserType.COMPANY, UserType.SITES])],
  }
];

const router = Router();
export default apiRouteHandler(dashboardRoutesArray, router, false);
