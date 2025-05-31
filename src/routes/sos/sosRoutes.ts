import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import sosController from "../../controllers/sos/sosController";
import { validation } from "../../utils/validations/validateRequest";

const sosRoutesArray: RouteProps[] = [
    // {
    //     method: "post",
    //     path: "/add-notification",
    //     handler: sosController.createNotification,
    //     validation: validation("notificationValidator"),
    //     middleware: [JwtAuth([UserType.GUARD])],
    // },
    // {
    //     method: "post",
    //     path: "/add-sos",
    //     handler: sosController.createSOSAlert,
    //     validation: validation("sosValidator"),
    //     middleware: [JwtAuth([UserType.GUARD])],
    // },
    {
        method: "get",
        path: "/get-sos",
        handler: sosController.getsos,
        middleware: [JwtAuth([UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.SITES])],
    }
]


const router = Router();
export default apiRouteHandler(sosRoutesArray, router, false);
