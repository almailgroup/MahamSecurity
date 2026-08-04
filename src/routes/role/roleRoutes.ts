import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import roleController from "../../controllers/role/roleController";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

// =============================== ROLE ROUTES =============================== //

const roleRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add",
        handler: roleController.addRole,
        validation: validation("createRoleValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_add"], [UserType.SUPERVISOR]: ["supervisor_role_list", "supervisor_role_add"] }),
        ],
    },
    {
        method: "get",
        path: "/list",
        handler: roleController.listRole,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_role_list"], [UserType.SUPERVISOR]: ["supervisor_role_list"] }),
        ],
    },
    {
        method: "get",
        path: "/details",
        handler: roleController.getRoleDetail,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])],
    },
    {
        method: "get",
        path: "/permission-list",
        handler: roleController.getPermission,
        middleware: [JwtAuth([UserType.SUB_ADMIN, UserType.SUPERVISOR])],
    },
    {
        method: "put",
        path: "/edit",
        handler: roleController.editRole,
        validation: validation("updateRoleValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_update"], [UserType.SUPERVISOR]: ["supervisor_role_list", "supervisor_role_update"] }),
        ],
    },
    {
        method: "put",
        path: "/update-status",
        handler: roleController.updateRoleStatus,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_update"], [UserType.SUPERVISOR]: ["supervisor_role_list", "supervisor_role_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete",
        handler: roleController.deleteRole,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_role_list", "admin_role_delete"], [UserType.SUPERVISOR]: ["supervisor_role_list", "supervisor_role_delete"] }),
        ],
    },
    {
        method: "post",
        path: "/add-sub-admin",
        handler: roleController.createSubAdmin,
        validation: validation("subAdminRoleValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_add"], [UserType.SUPERVISOR]: ["supervisor_list", "supervisor_add"] }),
        ],
    },
    {
        method: "put",
        path: "/update-sub-admin",
        handler: roleController.updateSubAdmin,
        validation: validation("updatedsubAdminRoleValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_update"], [UserType.SUPERVISOR]: ["supervisor_list", "supervisor_update"] }),
        ],
    },
    {
        method: "get",
        path: "/get-sub-admin",
        handler: roleController.getSubAdmin,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["sub_admin_list"], [UserType.SUPERVISOR]: ["supervisor_list"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-sub-admin",
        handler: roleController.deleteSubAdmin,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_delete"], [UserType.SUPERVISOR]: ["supervisor_list", "supervisor_delete"] }),
        ],
    },
    {
        method: "patch",
        path: "/update-sub-admin-status",
        handler: roleController.updateSubAdminStatus,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["sub_admin_list", "sub_admin_update"], [UserType.SUPERVISOR]: ["supervisor_list", "supervisor_update"] }),
        ],
    },
    {
        method: "get",
        path: "/role-templates",
        handler: roleController.getRoleTemplates,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
        ],
    },
    {
        method: "post",
        path: "/role-template/add",
        handler: roleController.addRoleTemplate,
        validation: validation("createRoleTemplateValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "put",
        path: "/role-template/edit",
        handler: roleController.editRoleTemplate,
        validation: validation("updateRoleTemplateValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "put",
        path: "/role-template/update-status",
        handler: roleController.updateRoleTemplateStatus,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "delete",
        path: "/role-template/delete",
        handler: roleController.deleteRoleTemplate,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
];

const router = Router();
export default apiRouteHandler(roleRoutesArray, router, false);
