import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import emailSmtpController from "../../controllers/company/emailSmtpController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const emailSmtpRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/create-email-settings",
        handler: emailSmtpController.createEmailSmtpSettings,
        validation: validation("emailSmtpValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["smtp_view", "smtp_update"] }),
        ],
    },
    {
        method: "get",
        path: "/get-email-settings",
        handler: emailSmtpController.getEmailSmtpSettings,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["smtp_view"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(emailSmtpRoutesArray, router, false);
