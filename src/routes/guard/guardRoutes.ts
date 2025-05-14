import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import guardTypeController from "../../controllers/guard/guardTypeController";
import guardController from "../../controllers/guard/guardController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";

const guardRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-guard-type",
        handler: guardTypeController.createGuardType,
        validation: validation("guardTypeValidator"),
    },
    {
        method: "get",
        path: "/get-guard-types",
        handler: guardTypeController.getGuardTypes,
    },
    {
        method: "put",
        path: "/update-guard-type",
        handler: guardTypeController.updateGuardType,
        validation: validation("updateGuardTypeValidator"),
    },
    {
        method: "delete",
        path: "/delete-guard-type",
        handler: guardTypeController.deleteGuardType,
    },
    {
        method: "get",
        path: "/active-guard-types",
        handler: guardTypeController.activeGuardTypes,
    },
    {
        method: "post",
        path: "/add-guard",
        handler: guardController.createGuard,
        validation: validation("guardValidator"),
        middleware: [JwtAuth([UserType.COMPANY])],
    },
    {
        method: "get",
        path: "/guard-list",
        handler: guardController.getAllGuards,
        middleware: [JwtAuth([UserType.COMPANY])],
    },
    {
        method: "put",
        path: "/update-guard",
        handler: guardController.updateGuard,
        validation: validation("guardupdateValidator"),
        middleware: [JwtAuth([UserType.COMPANY])],
    },
    {
        method: "delete",
        path: "/delete-guard",
        handler: guardController.deleteGuard,
        middleware: [JwtAuth([UserType.COMPANY])],
    }

];

const router = Router();
export default apiRouteHandler(guardRoutesArray, router, true);
