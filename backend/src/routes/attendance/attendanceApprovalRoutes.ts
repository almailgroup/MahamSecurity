import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceApprovalController from "../../controllers/attendance/attendanceApprovalController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const attendanceApprovalListMiddleware = [
  JwtAuth([
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
    UserType.GUARD,
  ]),
  checkUserPermissionMiddleware(
    {
      [UserType.COMPANY_ROLE]: ["attendance_approval_list"],
    },
    true
  ),
];

const attendanceApprovalActionMiddleware = [
  JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR]),
  checkUserPermissionMiddleware(
    {
      [UserType.COMPANY_ROLE]: ["attendance_approval_add"],
    },
    true
  ),
];

const attendanceApprovalRoutesArray: RouteProps[] = [
  {
    method: "get",
    path: "/list",
    handler: attendanceApprovalController.listAttendanceApprovals,
    middleware: attendanceApprovalListMiddleware,
  },
  {
    method: "get",
    path: "/detail",
    handler: attendanceApprovalController.getAttendanceApprovalDetail,
    middleware: attendanceApprovalListMiddleware,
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
  {
    method: "post",
    path: "/revoke-penalty",
    handler: attendanceApprovalController.revokeAttendanceApprovalPenalty,
    validation: validation("revokeAttendanceApprovalPenaltyValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_review"],
      }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(attendanceApprovalRoutesArray, router, false);
