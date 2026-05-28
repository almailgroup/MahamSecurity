import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import authController from "../../controllers/user/authController";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { createRateLimiter } from "../../utils/helper/rateLimiter";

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
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.SITES, UserType.GUARD]),
    ],
  },
  {
    method: "put",
    path: "/google-2fa-check",
    handler: authController.google2faCheck,
    validation: validation("google2faCheckValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.SITES, UserType.GUARD]),
    ],
  },
  {
    method: "post",
    path: "/google-2fa-verify",
    handler: authController.google2faVerify,
    validation: validation("google2faVerifyValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.SITES, UserType.GUARD]),
    ],
  },
  {
    method: "post",
    path: "/google2fa-login",
    handler: authController.google2faCheckLoginTime,
    validation: validation("google2faCheckLoginTimeValidator"),
  },
  {
    method: "post",
    path: "/forgot-password",
    handler: authController.forgotPassword,
    validation: validation("forgotPasswordValidator"),
    middleware: [createRateLimiter("forgotPassword")],
  },
  {
    method: "post",
    path: "/verify-otp",
    handler: authController.verifyOtp,
    validation: validation("verifyOtpValidator"),
  },
  {
    method: "post",
    path: "/resend-otp",
    handler: authController.resendOtp,
    validation: validation("resendOtpValidator"),
    middleware: [createRateLimiter("resendOtp")],
  },
  {
    method: "post",
    path: "/reset-password",
    handler: authController.resetPassword,
    validation: validation("resetPasswordValidator"),
  },
  {
    method: "post",
    path: "/change-password",
    handler: authController.changePassword,
    validation: validation("changePasswordValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
      checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_changes_password"], [UserType.SUPERVISOR]: ["company_changes_password"] }),
    ],
  },
  {
    method: "post",
    path: "/reset-user-password",
    handler: authController.resetUserPassword,
    validation: validation("resetUserPasswordValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
      checkUserPermissionMiddleware({
        [UserType.SUPERVISOR]: ["company_changes_password"],
        [UserType.SUB_ADMIN]: ["admin_changes_password"]
      }),
    ],
  },
  {
    method: "get",
    path: "/refresh-token",
    handler: authController.refreshToken,
  },
  {
    method: "patch",
    path: "/log-out",
    handler: authController.logOut,
    middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])],
  },
];

const router = Router();
export default apiRouteHandler(authRoutesArray, router, false);
