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
    handler: holidaySettingController.createHolidaySetting,
    validation: validation("holidaySettingValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/get-holiday-setting",
    handler: holidaySettingController.getHolidaySetting,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "put", 
    path: "/update-holiday-setting",
    handler: holidaySettingController.updateHolidaySetting,
    validation: validation("holidaySettingValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
];

const router = Router();
export default apiRouteHandler(holidaySettingRoutesArray, router, false);
