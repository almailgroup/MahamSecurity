import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import guardTypeController from "../../controllers/guard/guardTypeController";
import guardController from "../../controllers/guard/guardController";
import guardLeavePolicyController from "../../controllers/guard/guardLeavePolicyController";
import deleteGuardController from "../../controllers/guard/deleteGuardController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkPackageLimitMiddleware } from "../../middlewares/packageLimit";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { getGuardAssignedAssets } from "../../controllers/asset/assetController";

const guardRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-guard-type",
        handler: guardTypeController.createGuardType,
        validation: validation("guardTypeValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_type_list", "employee_type_add"] }),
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
                UserType.COMPANY_ROLE,
                UserType.COMPANY,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["company_list", "company_guard_list"],
                [UserType.COMPANY_ROLE]: ["employee_type_list"],
            }),
        ],
    },
    {
        method: "put",
        path: "/update-guard-type",
        handler: guardTypeController.updateGuardType,
        validation: validation("updateGuardTypeValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_type_list", "employee_type_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-guard-type",
        handler: guardTypeController.deleteGuardType,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_type_list", "employee_type_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/active-guard-types",
        handler: guardTypeController.activeGuardTypes,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_type_list", "employee_type_update"] }),
        ],
    },
    {
        method: "post",
        path: "/add-guard",
        handler: guardController.createGuard,
        validation: validation("guardValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkPackageLimitMiddleware(UserType.GUARD),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_add"] }),
        ],
    },
    {
        method: "get",
        path: "/guard-list",
        handler: guardController.getAllGuards,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["company_list", "company_guard_list"], [UserType.COMPANY_ROLE]: ["employee_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get-guard",
        handler: guardController.getGuardById,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["company_list", "company_guard_list", "company_guard_view"],
                [UserType.COMPANY_ROLE]: ["employee_view"],
            }),
        ],
    },
    {
        method: "put",
        path: "/update-guard",
        handler: guardController.updateGuard,
        validation: validation("guardupdateValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-guard",
        handler: guardController.deleteGuard,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/guard-status",
        handler: guardController.updateGaurdStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-all-guards-permanently",
        handler: deleteGuardController.deleteAllGuardsPermanently,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_delete"] }),
        ],
    },
    {
        method: "get",
        path: "/assets",
        handler: getGuardAssignedAssets,
        middleware: [JwtAuth([UserType.GUARD])],
    },
    {
        method: "get",
        path: "/:guardId/leave-balances",
        handler: guardLeavePolicyController.getLeaveBalances,
        validation: validation("guardIdParamValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "leave_list"] }),
        ],
    },
    {
        method: "get",
        path: "/:guardId/leave-policy/can-change",
        handler: guardLeavePolicyController.canChangePolicy,
        validation: validation("guardIdParamValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_update"] }),
        ],
    },
    {
        method: "put",
        path: "/:guardId/leave-policy/change",
        handler: guardLeavePolicyController.previewPolicyChange,
        validation: validation("guardIdParamValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_update"] }),
        ],
    },
    {
        method: "post",
        path: "/:guardId/leave-policy/confirm",
        handler: guardLeavePolicyController.confirmPolicyChangeHandler,
        validation: validation("confirmPolicyChangeValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["employee_list", "employee_update"] }),
        ],
    },
    {
        method: "post",
        path: "/send-manual-notification",
        handler: guardController.sendManualNotification,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["expire_document_notification"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(guardRoutesArray, router, false);
