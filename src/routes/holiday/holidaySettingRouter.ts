// routes/holiday/holidaySettingRoutes.ts

import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import holidaySettingController from "../../controllers/holiday/holidaySettingController";

const holidaySettingRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/add-holiday-setting",
    handler: holidaySettingController.upsertHolidaySettings,
    validation: validation("holidaySettingValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/get-holiday-setting",
    handler: holidaySettingController.getHolidaySetting,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR,UserType.GUARD,UserType.SITES])],
  },
  {
    method: "delete",
    path: "/delete-holiday-setting",
    handler: holidaySettingController.deleteHolidaySetting,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
];

const router = Router();
export default apiRouteHandler(holidaySettingRoutesArray, router, false);
