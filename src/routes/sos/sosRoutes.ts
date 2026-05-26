import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import sosController from "../../controllers/sos/sosController";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const sosRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/send-alert",
        handler: sosController.sosAlertNotification,
        validation: validation("sosAlertValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "get",
        path: "/history",
        handler: sosController.sosHistoryList,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["sos_list"] })
        ],
    },
    {
        method: "post",
        path: "/response",
        handler: sosController.addSosResponse,
        validation: validation("sosResponseValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR, UserType.GUARD])],
    },
    {
        method: "get",
        path: "/details/:id",
        handler: sosController.getSosDetails,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["sos_list"] })
        ],
    },
];

const router = Router();
export default apiRouteHandler(sosRoutesArray, router, false);
