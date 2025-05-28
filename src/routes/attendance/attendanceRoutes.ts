import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceController from "../../controllers/attendance/attendanceController";

const attendanceRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/check-in",
    handler: attendanceController.checkIn,
    validation: validation("checkInValidator"),
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "post",
    path: "/check-out",
    handler: attendanceController.checkOut,
    validation: validation("checkOutValidator"),
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "post",
    path: "/manual",
    handler: attendanceController.manualAttendance,
    validation: validation("manualAttendanceValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/attendance-list",
    handler: attendanceController.getAttendanceList,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
  },
  {
    method: "get",
    path: "/gaurd/attendance-list",
    handler: attendanceController.getGuardAttendanceList,
    middleware: [JwtAuth([UserType.GUARD])],
  },
  // {
  //   method: "get",
  //   path: "/summary",
  //   handler: attendanceController.getAttendanceSummary,
  //   middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
  // },
];

const router = Router();
export default apiRouteHandler(attendanceRoutesArray, router, false);
