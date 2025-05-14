import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import siteController from "../../controllers/site/siteController";
import { validation } from "../../utils/validations/validateRequest";

const siteRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-site",
        handler: siteController.createSite,
        validation: validation("siteValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/site-list",
        handler: siteController.getAllSites,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "put",
        path: "/update-site",
        handler: siteController.updateSite,
        validation: validation("siteUpdateValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "delete",
        path: "/delete-site",
        handler: siteController.deleteSite,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "patch",
        path: "/site-status",
        handler: siteController.updateSiteStatus,
        validation: validation("siteStatusValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
];

const router = Router();
export default apiRouteHandler(siteRoutesArray, router, true);
