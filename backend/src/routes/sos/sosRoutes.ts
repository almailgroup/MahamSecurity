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
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
        ],
    },
    {
        method: "get",
        path: "/history",
        handler: sosController.sosHistoryList,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
            ]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["sos_list"],
                [UserType.SUB_ADMIN]: ["admin_sos_list"]
            })
        ],
    },
    {
        method: "get",
        path: "/export",
        handler: sosController.exportSosHistory,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
            ]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["sos_list"],
                [UserType.SUB_ADMIN]: ["admin_sos_list"]
            })
        ],
    },
    {
        method: "post",
        path: "/response",
        handler: sosController.addSosResponse,
        validation: validation("sosResponseValidator"),
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
            ]),
            // Replying needs the same right as opening the alert (there is no separate reply key).
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["sos_list"],
                [UserType.SUB_ADMIN]: ["admin_sos_list"]
            })
        ],
    },
    {
        method: "get",
        path: "/details/:id",
        handler: sosController.getSosDetails,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
            ]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["sos_list"],
                [UserType.SUB_ADMIN]: ["admin_sos_list"]
            })
        ],
    },
];

const router = Router();
export default apiRouteHandler(sosRoutesArray, router, false);
