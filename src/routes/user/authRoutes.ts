import { Router } from "express";
import apiRouteHandler from "../../utils/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import authController from "../../controllers/user/authController";
import { UserType } from "../../utils/enum";
// import { checkPermission } from "../../utils/commonUtils";

// =============================== ADMIN AUTH ROUTES =============================== //

const authRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/ping",
    handler: authController.ping,
  },
  {
    method: "post",
    path: "/login",
    handler: authController.loginUser,
    validation: validation("loginValidator"),
  },
  {
    method: "patch",
    path: "/log-out",
    handler: authController.logOut,
    middleware: [JwtAuth([UserType.ADMIN])],
  },
];

const router = Router();
export default apiRouteHandler(authRoutesArray, router, true);
