import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import sosController from "../../controllers/sos/sosController";
import { validation } from "../../utils/validations/validateRequest";

const sosRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/send-alert",
        handler: sosController.sosAlertNotification,
        validation: validation("sosAlertValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
];

const router = Router();
export default apiRouteHandler(sosRoutesArray, router, false);
