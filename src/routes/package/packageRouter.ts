import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import packageController from "../../controllers/package/packageController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const packageRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-package",
        handler: packageController.createPackage,
        validation: validation("packageValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["package_list", "package_add"] })
        ],
    },
    {
        method: "get",
        path: "/get-package",
        handler: packageController.getPackage,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["package_list"] }),
        ],
    },
    {
        method: "put",
        path: "/update-package",
        handler: packageController.updatePackage,
        validation: validation("packageUpdateValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["package_list", "package_update"] })
        ],
    },
    {
        method: "delete",
        path: "/delete-package",
        handler: packageController.deletePackage,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["package_list", "package_delete"] })],
    },
    {
        method: "get",
        path: "/package-revenue-graph",
        handler: packageController.getPackageRevenueGraph,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            // checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_dashboard"] })
        ],
    },
];

const router = Router();
export default apiRouteHandler(packageRoutesArray, router, false);
