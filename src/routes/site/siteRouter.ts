import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import siteController from "../../controllers/site/siteController";
import { validation } from "../../utils/validations/validateRequest";
import { checkPackageLimitMiddleware } from "../../middlewares/packageLimit";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const siteRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-site",
        handler: siteController.createSite,
        validation: validation("siteValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkPackageLimitMiddleware(UserType.SITES),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["site_list", "site_add"] }),
        ],
    },
    {
        method: "get",
        path: "/site-list",
        handler: siteController.getAllSites,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_site_list"], [UserType.SUPERVISOR]: ["site_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get-site",
        handler: siteController.getSiteById,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["company_list", "company_site_list", "company_site_view"],
                [UserType.SUPERVISOR]: ["site_list", "site_view"],
            }),
        ],
    },
    {
        method: "put",
        path: "/update-site",
        handler: siteController.updateSite,
        validation: validation("siteUpdateValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["site_list", "site_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-site",
        handler: siteController.deleteSite,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["site_list", "site_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/site-status",
        handler: siteController.updateSiteStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["site_list", "site_update"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(siteRoutesArray, router, false);
