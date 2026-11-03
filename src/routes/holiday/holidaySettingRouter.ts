// routes/holiday/holidaySettingRoutes.ts

import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import holidaySettingController from "../../controllers/holiday/holidaySettingController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const holidaySettingRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/add-holiday-setting",
    handler: holidaySettingController.upsertHolidaySettings,
    validation: validation("holidaySettingValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["holiday_setting_view", "holiday_setting_update"] }),
    ],
  },
  {
    method: "get",
    path: "/get-holiday-setting",
    handler: holidaySettingController.getHolidaySetting,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD, UserType.SITE_SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["holiday_setting_view"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(holidaySettingRoutesArray, router, false);
