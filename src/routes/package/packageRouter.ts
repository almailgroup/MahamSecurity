import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import packageController from "../../controllers/package/packageController";


const packageRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-package",
        handler: packageController.createPackage,
        validation: validation("packageValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "get",
        path: "/get-package",
        handler: packageController.getPackage,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.SUPERVISOR, UserType.COMPANY, UserType.GUARD, UserType.MAINTENANCE, UserType.PATROLLING, UserType.SITES])]
    },
    {
        method: "put",
        path: "/update-package",
        handler: packageController.updatePackage,
        validation: validation("packageUpdateValidator"),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "delete",
        path: "/delete-package",
        handler: packageController.deletePackage,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    },
    {
        method: "get",
        path: "/package-revenue-graph",
        handler: packageController.getPackageRevenueGraph,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN])],
    }
]


const router = Router();
export default apiRouteHandler(packageRoutesArray, router, false);
