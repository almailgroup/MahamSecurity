import { Router } from "express";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import settingController from "../../controllers/setting/settingController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";



const settingRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-update-setting",
        handler: settingController.createAndUpdateSetting,
        validation: validation("settingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["admin_setting_view", "admin_setting_update"] })
        ],
    },
    {
        method: "get",
        path: "/get-setting",
        handler: settingController.getSetting,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["admin_setting_view"] })
        ],
    },
    {
        method: "delete",
        path: "/delete-setting",
        handler: settingController.deleteSetting,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
        ],
    }
]


const router = Router();
export default apiRouteHandler(settingRoutesArray, router, false);
