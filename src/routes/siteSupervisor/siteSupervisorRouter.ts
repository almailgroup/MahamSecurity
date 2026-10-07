import { Router } from "express";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import siteSupervisorController from "../../controllers/siteSupervisor/siteSupervisorController";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const siteSupervisorRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add",
        handler: siteSupervisorController.createSiteSupervisor,
        validation: validation("siteSupervisorValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_add"] }),
        ],
    },
    {
        method: "get",
        path: "/list",
        handler: siteSupervisorController.getAllSiteSupervisors,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_supervisor_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get",
        handler: siteSupervisorController.getSiteSupervisorById,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_supervisor_list"] }),
            // The edit form loads the same record, so update access is enough without view.
            checkUserPermissionMiddleware(
                { [UserType.COMPANY_ROLE]: ["site_supervisor_view", "site_supervisor_update"] },
                true
            ),
        ],
    },
    {
        method: "put",
        path: "/update",
        handler: siteSupervisorController.updateSiteSupervisor,
        validation: validation("siteSupervisorUpdateValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete",
        handler: siteSupervisorController.deleteSiteSupervisor,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/status",
        handler: siteSupervisorController.updateSiteSupervisorStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["site_supervisor_list", "site_supervisor_update"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(siteSupervisorRoutesArray, router, false);
