import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceApprovalController from "../../controllers/attendance/attendanceApprovalController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { SUPERVISOR_ATTENDANCE_PERMISSIONS } from "../../utils/helper/attendancePermissionHelper";

const attendanceApprovalActionMiddleware = [
  JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES]),
  checkUserPermissionMiddleware(
    {
      [UserType.SUPERVISOR]: [...SUPERVISOR_ATTENDANCE_PERMISSIONS],
    },
    true
  ),
];

const attendanceApprovalRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/list",
    handler: attendanceApprovalController.listAttendanceApprovals,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR])],
  },
  {
    method: "get",
    path: "/detail",
    handler: attendanceApprovalController.getAttendanceApprovalDetail,
    middleware: [JwtAuth([UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR])],
  },
  {
    method: "post",
    path: "/approve",
    handler: attendanceApprovalController.approveAttendanceApproval,
    validation: validation("approveAttendanceApprovalValidator"),
    middleware: attendanceApprovalActionMiddleware,
  },
  {
    method: "post",
    path: "/reject",
    handler: attendanceApprovalController.rejectAttendanceApproval,
    validation: validation("rejectAttendanceApprovalValidator"),
    middleware: attendanceApprovalActionMiddleware,
  },
];

const router = Router();
export default apiRouteHandler(attendanceApprovalRoutesArray, router, false);
