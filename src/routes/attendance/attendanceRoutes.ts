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
    path: "/manual/update",
    handler: attendanceController.manualAttendance,
    validation: validation("manualAttendanceUpdateValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
  },
  {
    method: "post",
    path: "/manual/create",
    handler: attendanceController.createManualAttendance,
    validation: validation("manualAttendanceCreateValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES])],
  },
  {
    method: "get",
    path: "/running",
    handler: attendanceController.getRunningAttendance,
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "get",
    path: "/monthly-summary",
    handler: attendanceController.getMonthlyAttendanceSummary,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
];

const router = Router();
export default apiRouteHandler(attendanceRoutesArray, router, false);
