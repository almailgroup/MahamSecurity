import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import shiftController from "../../controllers/shifting/shiftController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const shiftingRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-shifting",
        handler: shiftController.createShifting,
        validation: validation("shiftingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["shifting_list", "shifting_add"] }),
        ],
    },
    {
        method: "get",
        path: "/shift-list",
        handler: shiftController.getAllShifts,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["shifting_list"] }),
        ],
    },
    {
        method: "put",
        path: "/update-shifting",
        handler: shiftController.updateShifting,
        validation: validation("updateShiftingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["shifting_list", "shifting_update"] }),
        ],
    },
    {
        method: "patch",
        path: "/shifting-status",
        handler: shiftController.updateShiftingStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["shifting_list", "shifting_update"] }),
        ],
    },
    {
        method: "delete",
        path: "/delete-shifting",
        handler: shiftController.deleteShifting,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["shifting_list", "shifting_delete"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(shiftingRoutesArray, router, false);
