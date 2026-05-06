import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceController from "../../controllers/attendance/attendanceController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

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
    path: "/selfie-verification",
    handler: attendanceController.uploadSelfieVerification,
    validation: validation("selfieVerificationValidator"),
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "post",
    path: "/manual/update",
    handler: attendanceController.manualAttendance,
    validation: validation("manualAttendanceUpdateValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["attendance_list", "attendance_upsert_manual"] }),
    ],
  },
  {
    method: "post",
    path: "/manual/create",
    handler: attendanceController.createManualAttendance,
    validation: validation("manualAttendanceCreateValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
      checkUserPermissionMiddleware({
        [UserType.SUPERVISOR]: ["attendance_list", "attendance_upsert_manual"],
      }),
    ],
  },
  {
    method: "get",
    path: "/running",
    handler: attendanceController.getRunningAttendance,
    middleware: [JwtAuth([UserType.GUARD])],
  },
  {
    method: "delete",
    path: "/delete_attendance",
    handler: attendanceController.deleteAttendance,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["attendance_list", "attendance_delete"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(attendanceRoutesArray, router, false);
