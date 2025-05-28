import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import dailyAttendanceController from "../../controllers/attendance/dailyAttendanceController";

const dailyAttendanceRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/attendance-list",
    handler: dailyAttendanceController.getDailyAttendanceSummary,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
  },
  {
    method: "patch",
    path: "/:attendanceId/status",
    handler: dailyAttendanceController.updateDailyAttendanceStatus,
    validation: validation("updateDailyAttendanceStatus"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/:attendanceId",
    handler: dailyAttendanceController.getDailyAttendanceDetails,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD])],
  },
  {
    method: "get",
    path: "/guard/:guardId",
    handler: dailyAttendanceController.getGuardDailyAttendance,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD])],
  },
];

const router = Router();
export default apiRouteHandler(dailyAttendanceRoutesArray, router, false); 