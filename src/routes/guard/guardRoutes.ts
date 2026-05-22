import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import guardTypeController from "../../controllers/guard/guardTypeController";
import guardController from "../../controllers/guard/guardController";
import deleteGuardController from "../../controllers/guard/deleteGuardController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkPackageLimitMiddleware } from "../../middlewares/packageLimit";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const guardRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-guard-type",
        handler: guardTypeController.createGuardType,
        validation: validation("guardTypeValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_type_list", "guard_type_add"] }),
        ],
    },
    {
        method: "get",
        path: "/get-guard-types",
        handler: guardTypeController.getGuardTypes,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.SUPERVISOR,
                UserType.COMPANY,
                UserType.GUARD,
                UserType.SITES,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["company_list", "company_guard_list"],
                [UserType.SUPERVISOR]: ["guard_type_list"],
            }),
        ],
    },
    {
        method: "put",
        path: "/update-guard-type",
        handler: guardTypeController.updateGuardType,
        validation: validation("updateGuardTypeValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_type_list", "guard_type_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-guard-type",
        handler: guardTypeController.deleteGuardType,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_type_list", "guard_type_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/active-guard-types",
        handler: guardTypeController.activeGuardTypes,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_type_list", "guard_type_update"] }),
        ],
    },
    {
        method: "post",
        path: "/add-guard",
        handler: guardController.createGuard,
        validation: validation("guardValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkPackageLimitMiddleware(UserType.GUARD),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_list", "guard_add"] }),
        ],
    },
    {
        method: "get",
        path: "/guard-list",
        handler: guardController.getAllGuards,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_guard_list"], [UserType.SUPERVISOR]: ["guard_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get-guard",
        handler: guardController.getGuardById,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["company_list", "company_guard_list", "company_guard_view"],
                [UserType.SUPERVISOR]: ["guard_view"],
            }),
        ],
    },
    {
        method: "put",
        path: "/update-guard",
        handler: guardController.updateGuard,
        validation: validation("guardupdateValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_list", "guard_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-guard",
        handler: guardController.deleteGuard,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_list", "guard_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/guard-status",
        handler: guardController.updateGaurdStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_list", "guard_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-all-guards-permanently",
        handler: deleteGuardController.deleteAllGuardsPermanently,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["guard_list", "guard_delete"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(guardRoutesArray, router, false);
