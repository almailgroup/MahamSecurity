import { Router } from "express";
// import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
// import JwtAuth from "../../middlewares/jwtAuth";
// import { UserType } from "../../utils/enum";
// import availabilitySettingController from "../../controllers/availability/availabilitySettingController";
// import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const availabilitySettingRoutesArray: /* RouteProps[] */ any[] = [
  // Availability settings temporarily disabled
  // {
  //   method: "post",
  //   path: "/set-availability-setting",
  //   handler: availabilitySettingController.upsertAvailabilitySetting,
  //   // validation: validation("availabilitySettingValidator"),
  //   middleware: [
  //     JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
  //     checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["availability_setting_view", "availability_setting_update"] }),
  //   ],
  // },
  // {
  //   method: "get",
  //   path: "/get-availability-setting",
  //   handler: availabilitySettingController.getAvailabilitySetting,
  //   middleware: [
  //     JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
  //     checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["availability_setting_view"] }),
  //   ],
  // },
];

const router = Router();
export default apiRouteHandler(availabilitySettingRoutesArray, router, false);
