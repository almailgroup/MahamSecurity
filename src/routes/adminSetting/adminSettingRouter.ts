import { Router } from "express";
import adminSettingController from "../../controllers/adminSetting/adminSettingController";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const routes: RouteProps[] = [
    {
        method: "get",
        path: "/",
        handler: adminSettingController.getAdminSetting,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["common_setting_view"],
            }),
        ],
    },
    {
        method: "post",
        path: "/",
        handler: adminSettingController.updateAdminSetting,
        validation: validation("adminSettingValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["common_setting_view", "common_setting_update"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(routes, router, false);
