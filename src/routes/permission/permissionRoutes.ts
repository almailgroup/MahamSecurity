import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import permissionController from "../../controllers/permission/permissionController";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";

// =============================== PERMISSION ROUTES =============================== //

const permissionRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add",
        handler: permissionController.addPermission,
        validation: validation('adminPermissionValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])]
    },
    {
        method: "get",
        path: "/list",
        handler: permissionController.listPermission,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])]
    },
    {
        method: "get",
        path: "/details",
        handler: permissionController.getPermissionDetail,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])]
    },
    {
        method: "put",
        path: "/edit",
        handler: permissionController.editPermission,
        validation: validation('adminPermissionValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])]
    },
    {
        method: "delete",
        path: "/delete",
        handler: permissionController.deletePermission,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])]
    },
];

const router = Router();
export default apiRouteHandler(permissionRoutesArray, router, false);

