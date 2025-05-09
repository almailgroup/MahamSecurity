import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import emailSmtpController from "../../controllers/company/emailSmtpController";
import { validation } from "../../utils/validations/validateRequest";


const emailSmtpRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/crete-email-settings",
        handler: emailSmtpController.saveEmailSmtpSettings,
        validation: validation("emailSmtpValidator"),
    },
    {
        method: "get",
        path:"/get-email-settings",
        handler: emailSmtpController.getEmailSmtpSettings
    },
    {
        method: "put",
        path: "/update-email-settings",
        handler: emailSmtpController.updateEmailSmtpSettings
    },
];

const router = Router();
export default apiRouteHandler(emailSmtpRoutesArray, router, true);
