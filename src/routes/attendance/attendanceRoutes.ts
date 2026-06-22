import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceController from "../../controllers/attendance/attendanceController";
import manualEntryController from "../../controllers/attendance/manualEntryController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const manualEntryMiddleware = [
  JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
  checkUserPermissionMiddleware({
    [UserType.SUPERVISOR]: ["attendance_list", "attendance_upsert_manual"],
  }),
];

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
    middleware: manualEntryMiddleware,
  },
  {
    method: "post",
    path: "/manual/create",
    handler: attendanceController.createManualAttendance,
    validation: validation("manualAttendanceCreateValidator"),
    middleware: manualEntryMiddleware,
  },
  {
    method: "post",
    path: "/manual/times",
    handler: attendanceController.createManualAttendanceTimes,
    validation: validation("manualAttendanceTimesValidator"),
    middleware: manualEntryMiddleware,
  },
  {
    method: "get",
    path: "/manual/list",
    handler: manualEntryController.listManualEntryRequests,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/manual/detail",
    handler: manualEntryController.getManualEntryRequestDetail,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/manual/shift-context",
    handler: manualEntryController.getManualEntryShiftContext,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR])],
  },
  {
    method: "post",
    path: "/manual/approve",
    handler: manualEntryController.approveManualEntryRequest,
    validation: validation("approveManualEntryRequestValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "post",
    path: "/manual/reject",
    handler: manualEntryController.rejectManualEntryRequest,
    validation: validation("rejectManualEntryRequestValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
  },
  {
    method: "post",
    path: "/manual/cancel",
    handler: manualEntryController.cancelManualEntryRequest,
    validation: validation("cancelManualEntryRequestValidator"),
    middleware: [JwtAuth([UserType.SITES])],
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
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["attendance_list", "attendance_delete"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(attendanceRoutesArray, router, false);
