import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import supportRoleCommonController from "../../controllers/common/supportRoleCommonController";

const supportRoleCommonRoutesArray: RouteProps[] = [
    {
        method: "get",
        path: "/roles-list",
        handler: supportRoleCommonController.listSupportRoleCommonRoles,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
        ],
    },
    {
        method: "get",
        path: "/guard-default-site",
        handler: supportRoleCommonController.getSupportRoleCommonGuardDefaultSite,
        middleware: [JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE])],
    },
    {
        method: "get",
        path: "/role-users",
        handler: supportRoleCommonController.listSupportRoleCommonRoleUsers,
        middleware: [JwtAuth([UserType.ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE])],
    },
];

const router = Router();
export default apiRouteHandler(supportRoleCommonRoutesArray, router, false);
