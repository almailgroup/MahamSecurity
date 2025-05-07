import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { createGuardType, deleteGuardType, getGuardTypes, updateGuardType } from "../../controllers/user/guardTypeController";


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
    
];

const router = Router();
export default apiRouteHandler(guardRoutesArray, router, true);
