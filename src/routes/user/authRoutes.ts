import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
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
    method: "put",
    path: "/generate-google-2fa",
    handler: authController.generateGoogle2fa,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY]),
    ],
  },
  {
    method: "put",
    path: "/google-2fa-check",
    handler: authController.google2faCheck,
    validation: validation("google2faCheckValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY]),
    ],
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
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY]),
    ],
  },
  {
    method: 'post',
    path: '/verify-otp',
    handler: authController.verifyOtp,
    validation: validation('verifyOtpValidator'),
  },
  {
    method: 'post',
    path: '/resend-otp',
    handler: authController.resendOtp,
    validation: validation('resendOtpValidator'),
  },
  {
    method: "put",
    path: "/reset-password",
    handler: authController.resetPassword,
    validation: validation("resetPasswordValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY]),
    ],
  },
  {
    method: "put",
    path: "/change-password",
    handler: authController.changePassword,
    validation: validation("changePasswordValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY]),
    ],
  },
  {
    method: 'get',
    path: '/refresh-token',
    handler: authController.refreshToken,
  },
  {
    method: "patch",
    path: "/log-out",
    handler: authController.logOut,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY]),
    ],
  },
];

const router = Router();
export default apiRouteHandler(authRoutesArray, router, true);
