import { Router } from "express";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import apiRouteHandler from "../../utils/handler/routehandler";
import { RouteProps } from "../../utils/interface/common";
import { validation } from "../../utils/validations/validateRequest";
import settingController from "../../controllers/setting/settingController";
import selfieReminderSettingController from "../../controllers/setting/selfieReminderSettingController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const settingRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-update-setting",
        handler: settingController.createAndUpdateSetting,
        validation: validation("settingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["common_setting_view", "common_setting_update"] }),
        ],
    },
    {
        method: "get",
        path: "/get-setting",
        handler: settingController.getSetting,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["common_setting_view"] }),
        ],
    },
    {
        method: "get",
        path: "/v2/get-setting",
        handler: settingController.v2GetSetting,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["common_setting_view"] }),
        ],
    },
    {
        method: "get",
        path: "/selfie-reminder",
        handler: selfieReminderSettingController.getSelfieReminderSettings,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["selfie_reminder_setting_view"] }),
        ],
    },
    {
        method: "put",
        path: "/selfie-reminder",
        handler: selfieReminderSettingController.updateSelfieReminderSettings,
        validation: validation("selfieReminderSettingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["selfie_reminder_setting_view", "selfie_reminder_setting_update"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(settingRoutesArray, router, false);
