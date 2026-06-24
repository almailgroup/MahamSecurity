import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceApprovalController from "../../controllers/attendance/attendanceApprovalController";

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
    middleware: [JwtAuth([UserType.COMPANY, UserType.SITES])],
  },
  {
    method: "post",
    path: "/reject",
    handler: attendanceApprovalController.rejectAttendanceApproval,
    validation: validation("rejectAttendanceApprovalValidator"),
    middleware: [JwtAuth([UserType.COMPANY, UserType.SITES])],
  },
];

const router = Router();
export default apiRouteHandler(attendanceApprovalRoutesArray, router, false);
