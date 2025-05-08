import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { activeGuardTypes, createGuardType, deleteGuardType, getGuardTypes, updateGuardType } from "../../controllers/guard/guardTypeController";
import { createGuard, deleteGuard, getAllGuards, updateGuard } from "../../controllers/guard/guardController";


const guardRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-guard-type",
        handler: createGuardType,
        validation: validation("guardTypeValidator"),
    },
    {
        method: "get",
        path: "/get-guard-types",
        handler: getGuardTypes,
    },
    {
        method: "put",
        path: "/update-guard-type",
        handler: updateGuardType,
        validation: validation("guardTypeValidator"),
    },
    {
        method: "delete",
        path: "/delete-guard-type",
        handler: deleteGuardType,
    },
    {
        method: "get",
        path: "/active-guard-types",
        handler: activeGuardTypes,
    },
    {
        method: "post",
        path: "/add-guard",
        handler: createGuard,
        validation: validation("guardValidator"),
    },
    {
        method: "get",
        path: "/guard-list",
        handler: getAllGuards
    },
    {
        method: "put",
        path: "/update-guard",
        handler: updateGuard,
        validation: validation("guardupdateValidator"),
    },
    {
        method: "delete",
        path: "/delete-guard",
        handler: deleteGuard
    }

];

const router = Router();
export default apiRouteHandler(guardRoutesArray, router, true);
