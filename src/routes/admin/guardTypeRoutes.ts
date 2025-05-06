import { Router } from "express";
import {createGuardType, deleteGuardType, getGuardTypeById, getGuardTypes, updateGuardType,} from "../../controllers/user/guardTypeController";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/routehandler";
import { validation } from "../../utils/validations/validateRequest";


const guardTypeRoutesArray: RouteProps[] = [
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
        method: "get",
        path: "/get-guard-type",
        handler: getGuardTypeById,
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
export default apiRouteHandler(guardTypeRoutesArray, router, true);

