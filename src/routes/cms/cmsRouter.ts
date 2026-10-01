import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import cmsController from "../../controllers/cms/cmsController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const cmsRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-cms",
        handler: cmsController.createcms,
        validation: validation("cmsValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_cms_page_view", "admin_cms_update"],
                [UserType.COMPANY_ROLE]: ["company_cms_page_view", "company_cms_update"],
            }),
        ],
    },
    {
        method: "get",
        path: "/get-cms",
        handler: cmsController.getcms,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_cms_page_view"], [UserType.COMPANY_ROLE]: ["company_cms_page_view"] }),
        ],
    },
    {
        method: "get",
        path: "/public-cms",
        handler: cmsController.getPublicCms,
    },
];

const router = Router();
export default apiRouteHandler(cmsRoutesArray, router, false);
