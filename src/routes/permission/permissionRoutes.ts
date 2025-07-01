import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import permissionController from "../../controllers/permission/permissionController";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

// =============================== PERMISSION ROUTES =============================== //

const permissionRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add",
        handler: permissionController.addPermission,
        validation: validation('addPermissionValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "get",
        path: "/list",
        handler: permissionController.listPermission,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY]), ,
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["supervisor_role_add", "supervisor_role_update"], [UserType.SUPERVISOR]: ["supervisor_role_add", "supervisor_role_update"] })
        ]
    },
    {
        method: "put",
        path: "/edit",
        handler: permissionController.editPermission,
        validation: validation('updatePermissionValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "delete",
        path: "/delete",
        handler: permissionController.deletePermission,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
];

const router = Router();
export default apiRouteHandler(permissionRoutesArray, router, false);

