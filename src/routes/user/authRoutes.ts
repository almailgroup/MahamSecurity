import { Router } from "express";
import apiRouteHandler from "../../utils/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import authController from "../../controllers/user/authController";
import { UserType } from "../../utils/enum";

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
    method: "post",
    path: "/generate-google-2fa",
    handler: authController.generateGoogle2fa,
    validation: validation("generateGoogle2faValidator"),
    middleware: [JwtAuth([UserType.ADMIN])],
  },
  {
    method: "put",
    path: "/google-2fa-check",
    handler: authController.google2faCheck,
    validation: validation("google2faCheckValidator"),
    middleware: [JwtAuth([UserType.ADMIN])],
  },
  {
    method: "post",
    path: "/google2fa-login",
    handler: authController.google2faCheckLoginTime,
    validation: validation("google2faCheckValidator"),
  },
  {
    method: "post",
    path: "/forgot-password",
    handler: authController.forgotPassword,
    validation: validation("forgotPasswordValidator"),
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
