import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import leavePolicyController from "../../controllers/leavePolicy/leavePolicyController";
import leaveSettingController from "../../controllers/leaveSetting/leaveSettingController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";


const leaveSettingRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-leave-setting",
        handler: leaveSettingController.createLeaveSetting,
        validation: validation("leaveSettingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["leave_setting_view", "leave_setting_update"] })
        ],
    },
    {
        method: "get",
        path: "/get-leave-setting",
        handler: leaveSettingController.getLeaveSetting,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["leave_setting_view"] })
        ],
    }
]


const router = Router();
export default apiRouteHandler(leaveSettingRoutesArray, router, false);
