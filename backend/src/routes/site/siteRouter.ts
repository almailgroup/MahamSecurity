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
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkPackageLimitMiddleware(UserType.SITE_MANAGEMENT),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_list", "site_add"] }),
        ],
    },
    {
        method: "get",
        path: "/site-list",
        handler: siteController.getAllSites,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_site_list"], [UserType.COMPANY_ROLE]: ["site_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get-site",
        handler: siteController.getSiteById,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["company_list", "company_site_list", "company_site_view"],
                [UserType.COMPANY_ROLE]: ["site_list", "site_view"],
            }),
        ],
    },
    {
        method: "put",
        path: "/update-site",
        handler: siteController.updateSite,
        validation: validation("siteUpdateValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_list", "site_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-site",
        handler: siteController.deleteSite,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_list", "site_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/site-status",
        handler: siteController.updateSiteStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_list", "site_update"] }),
        ],
    },
    {
        // Overwrites the site's qrKey with a new one — old key is immediately invalid
        // Used by Company/Supervisor managing a site from the admin panel
        method: "post",
        path: "/regenerate-qr",
        handler: siteController.regenerateSiteQRCode,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_list", "site_qr"] }),
        ],
    },
    {
        // Self-service: site user generates/regenerates their own QR from the site settings panel
        // siteId is taken from req.user._id — no body param needed
        method: "post",
        path: "/my-qr",
        handler: siteController.generateMySiteQRCode,
        middleware: [
            JwtAuth([UserType.SITE_MANAGEMENT]),
        ],
    },
];

const router = Router();
export default apiRouteHandler(siteRoutesArray, router, false);
