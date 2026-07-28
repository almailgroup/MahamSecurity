import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import sendNotificationController from "../../controllers/sendNotification/sendNotificationController";

const sendNotificationRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/send",
    handler: sendNotificationController.createSendNotification,
    validation: validation("sendNotificationCreateValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({
        [UserType.SUB_ADMIN]: ["admin_send_notification_add"],
        [UserType.SUPERVISOR]: ["company_send_notification_add"],
      }),
    ],
  },
  {
    method: "post",
    path: "/resend",
    handler: sendNotificationController.resendSendNotification,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({
        [UserType.SUB_ADMIN]: ["admin_send_notification_add"],
        [UserType.SUPERVISOR]: ["company_send_notification_add"],
      }),
    ],
  },
  {
    method: "get",
    path: "/list",
    handler: sendNotificationController.listSentNotifications,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({
        [UserType.SUB_ADMIN]: ["admin_send_notification_list"],
        [UserType.SUPERVISOR]: ["company_send_notification_list"],
      }),
    ],
  },
  {
    method: "get",
    path: "/roles",
    handler: sendNotificationController.listSendNotificationRoles,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: [
            "admin_send_notification_list",
            "admin_send_notification_add",
            "admin_send_email_list",
            "admin_send_email_add",
          ],
          [UserType.SUPERVISOR]: [
            "company_send_notification_list",
            "company_send_notification_add",
            "company_send_email_list",
            "company_send_email_add",
          ],
        },
        true
      ),
    ],
  },
  {
    method: "get",
    path: "/sites",
    handler: sendNotificationController.listSendNotificationSites,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware(
        {
          [UserType.SUB_ADMIN]: [
            "admin_send_notification_list",
            "admin_send_notification_add",
            "admin_send_email_list",
            "admin_send_email_add",
          ],
          [UserType.SUPERVISOR]: [
            "company_send_notification_list",
            "company_send_notification_add",
            "company_send_email_list",
            "company_send_email_add",
          ],
        },
        true
      ),
    ],
  },
];

const router = Router();
export default apiRouteHandler(sendNotificationRoutesArray, router, false);
