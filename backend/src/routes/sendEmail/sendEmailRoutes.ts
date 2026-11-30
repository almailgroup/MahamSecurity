import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import sendEmailController from "../../controllers/sendEmail/sendEmailController";

const sendEmailRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/send",
    handler: sendEmailController.createSendEmail,
    validation: validation("sendEmailCreateValidator"),
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.SUB_ADMIN]: ["admin_send_email_add"],
        [UserType.COMPANY_ROLE]: ["company_send_email_add"],
      }),
    ],
  },
  {
    method: "get",
    path: "/list",
    handler: sendEmailController.listSentEmails,
    middleware: [
      JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.SUB_ADMIN]: ["admin_send_email_list"],
        [UserType.COMPANY_ROLE]: ["company_send_email_list"],
      }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(sendEmailRoutesArray, router, false);
