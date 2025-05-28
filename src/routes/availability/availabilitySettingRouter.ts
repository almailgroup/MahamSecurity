import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import availabilitySettingController from "../../controllers/availability/availabilitySettingController";

const availabilitySettingRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/set-availability-setting",
    handler: availabilitySettingController.upsertAvailabilitySetting,
    // validation: validation("availabilitySettingValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/get-availability-setting",
    handler: availabilitySettingController.getAvailabilitySetting,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  }
];

const router = Router();
export default apiRouteHandler(availabilitySettingRoutesArray, router, false);
