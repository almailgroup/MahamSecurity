import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import dailyAttendanceController from "../../controllers/attendance/dailyAttendanceController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { SUPERVISOR_ATTENDANCE_PERMISSIONS } from "../../utils/helper/attendancePermissionHelper";

const dailyAttendanceRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/list",
    handler: dailyAttendanceController.getDailyAttendanceSummary,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["attendance_list"] }),
    ],
  },
  {
    method: "get",
    path: "/export-list",
    handler: dailyAttendanceController.exportDailyAttendanceList,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["attendance_list"] }),
    ],
  },
  {
    method: "patch",
    path: "/:attendanceId/status",
    handler: dailyAttendanceController.updateDailyAttendanceStatus,
    // validation: validation("updateDailyAttendanceStatus"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      // Same rule as the other attendance changes (/attendance/manual/update, /delete_attendance).
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: [...SUPERVISOR_ATTENDANCE_PERMISSIONS] }, true),
    ],
  },
  {
    method: "get",
    path: "/get-one",
    handler: dailyAttendanceController.getDailyAttendanceDetails,
    middleware: [
      JwtAuth([
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.GUARD,
      ]),
    ],
  },
  {
    method: "get",
    path: "/user-list",
    handler: dailyAttendanceController.getUserDailyAttendance,
    middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
  },
];

const router = Router();
export default apiRouteHandler(dailyAttendanceRoutesArray, router, false);
