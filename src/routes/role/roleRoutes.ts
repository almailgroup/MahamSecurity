import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import roleController from "../../controllers/role/roleController";
import { checkPermission } from "../../utils/helper/userHelper";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";

// =============================== ROLE ROUTES =============================== //

const roleRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add",
        handler: roleController.addRole,
        validation: validation('adminRoleValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            // checkPermission(["role_add"])
        ]
    },
    {
        method: "get",
        path: "/list",
        handler: roleController.listRole,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])]
    },
    {
        method: "get",
        path: "/details",
        handler: roleController.getRoleDetail,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])]
    },
    {
        method: "put",
        path: "/edit",
        handler: roleController.editRole,
        validation: validation('adminRoleValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            // checkPermission(["role_update"])
        ]
    },
    {
        method: "put",
        path: "/update-status",
        handler: roleController.updateRoleStatus,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            // checkPermission(["role_update"])
        ]
    },
    {
        method: "delete",
        path: "/delete",
        handler: roleController.deleteRole,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR]),
            // checkPermission(["role_delete"])
        ]
    },
];

const router = Router();
export default apiRouteHandler(roleRoutesArray, router, true);

