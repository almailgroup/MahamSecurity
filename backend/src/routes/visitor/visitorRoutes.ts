import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import visitorController from "../../controllers/visitor/visitorController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const visitorRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-visitor",
        handler: visitorController.createVisitor,
        validation: validation("visitorValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "get",
        path: "/get-visitors",
        handler: visitorController.getVisitor,
        middleware: [
            JwtAuth([
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["visitor_list"] }),
        ],
    },
    {
        method: "get",
        path: "/visitor-details/:id",
        handler: visitorController.getVisitorDetails,
        middleware: [
            JwtAuth([
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
        ],
    },
    {
        method: "put",
        path: "/update-visitor",
        handler: visitorController.updateVisitor,
        validation: validation("visitorUpdateValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "delete",
        path: "/delete-visitor/:id",
        handler: visitorController.deleteVisitor,
        middleware: [
            JwtAuth([UserType.GUARD, UserType.COMPANY_ROLE, UserType.COMPANY, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["visitor_list", "visitor_delete"] }),
        ],
    },
    {
        method: "post",
        path: "/scan",
        handler: visitorController.scanVisitorQR,
        validation: validation("visitorScanValidator"),
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "get",
        path: "/scan-history/:id",
        handler: visitorController.getVisitorScanHistory,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["visitor_list"] }),
        ],
    },
    {
        method: "get",
        path: "/public/pass/:id",
        handler: visitorController.getPublicVisitorPass,
        middleware: [], // Public endpoint
    },
    {
        method: "get",
        path: "/export",
        handler: visitorController.exportVisitors,
        middleware: [
            JwtAuth([
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["visitor_list"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(visitorRoutesArray, router, false);
