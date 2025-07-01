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
        validation: validation('createRoleValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
        checkUserPermissionMiddleware(["supervisor_role_add"])
        ]
    },
    {
        method: "get",
        path: "/list",
        handler: roleController.listRole,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
        checkUserPermissionMiddleware(["supervisor_role_list"])]
    },
    {
        method: "get",
        path: "/details",
        handler: roleController.getRoleDetail,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])
            , checkUserPermissionMiddleware(["guard_type_update"])]
    },
    {
        method: "get",
        path: "/permission-list",
        handler: roleController.getPermission,
        middleware: [JwtAuth([UserType.SUB_ADMIN, UserType.SUPERVISOR])]
    },
    {
        method: "put",
        path: "/edit",
        handler: roleController.editRole,
        validation: validation('updateRoleValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
        checkUserPermissionMiddleware(["supervisor_role_update"])
        ]
    },
    {
        method: "put",
        path: "/update-status",
        handler: roleController.updateRoleStatus,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
        checkUserPermissionMiddleware(["supervisor_role_update"])
        ]
    },
    {
        method: "delete",
        path: "/delete",
        handler: roleController.deleteRole,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
        checkUserPermissionMiddleware(["supervisor_role_delete"])
        ]
    },
    {
        method: "post",
        path: "/add-sub-admin",
        handler: roleController.createSubAdmin,
        validation: validation('subAdminRoleValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]), checkUserPermissionMiddleware(["supervisor_add"])]
    },
    {
        method: "put",
        path: "/update-sub-admin",
        handler: roleController.updateSubAdmin,
        validation: validation('updatedsubAdminRoleValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]), checkUserPermissionMiddleware(["supervisor_update"])]
    },
    {
        method: "get",
        path: "/get-sub-admin",
        handler: roleController.getSubAdmin,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]), checkUserPermissionMiddleware(["supervisor_list"])]
    },
    {
        method: "delete",
        path: "/delete-sub-admin",
        handler: roleController.deleteSubAdmin,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]), checkUserPermissionMiddleware(["supervisor_delete"])]
    },
    {
        method: "patch",
        path: "/update-sub-admin-status",
        handler: roleController.updateSubAdminStatus,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]), checkUserPermissionMiddleware(["supervisor_update"])]
    }
];

const router = Router();
export default apiRouteHandler(roleRoutesArray, router, false);

