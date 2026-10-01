import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import {
  exportMissedSelfieReminders,
  listMissedSelfieReminders,
  sendManualSelfieReminder,
  uploadSelfieReminderImage,
} from "../../controllers/selfieReminder/selfieReminderController";
import { SUPERVISOR_ATTENDANCE_PERMISSIONS } from "../../utils/helper/attendancePermissionHelper";

const supervisorAttendancePermissionMiddleware = checkUserPermissionMiddleware(
  {
    [UserType.COMPANY_ROLE]: [...SUPERVISOR_ATTENDANCE_PERMISSIONS],
  },
  true
);

const supervisorMissedSelfiePermissionMiddleware = checkUserPermissionMiddleware(
  {
    [UserType.COMPANY_ROLE]: ["missed_selfie_list"],
  },
  true
);

const selfieReminderRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/send",
    handler: sendManualSelfieReminder,
    validation: validation("sendSelfieReminderValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      supervisorAttendancePermissionMiddleware,
    ],
  },
  {
    method: "post",
    path: "/upload",
    handler: uploadSelfieReminderImage,
    validation: validation("uploadSelfieReminderValidator"),
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "get",
    path: "/missed/export",
    handler: exportMissedSelfieReminders,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR]),
      supervisorMissedSelfiePermissionMiddleware,
    ],
  },
  {
    method: "get",
    path: "/missed",
    handler: listMissedSelfieReminders,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR]),
      supervisorMissedSelfiePermissionMiddleware,
    ],
  },
];

const router = Router();
export default apiRouteHandler(selfieReminderRoutesArray, router, false);
