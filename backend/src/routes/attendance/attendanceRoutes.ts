import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceController from "../../controllers/attendance/attendanceController";
import manualEntryController from "../../controllers/attendance/manualEntryController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import { SUPERVISOR_ATTENDANCE_PERMISSIONS } from "../../utils/helper/attendancePermissionHelper";

const supervisorAttendancePermissionMiddleware = checkUserPermissionMiddleware(
  {
    [UserType.COMPANY_ROLE]: [...SUPERVISOR_ATTENDANCE_PERMISSIONS],
  },
  true
);

const manualEntryListMiddleware = [
  JwtAuth([
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
    UserType.GUARD,
  ]),
  checkUserPermissionMiddleware(
    {
      [UserType.COMPANY_ROLE]: ["manual_entry_list"],
    },
    true
  ),
];

const manualEntryActionMiddleware = [
  JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
  checkUserPermissionMiddleware(
    {
      [UserType.COMPANY_ROLE]: ["manual_entry_add"],
    },
    true
  ),
];

const manualEntryMiddleware = [
  JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR]),
  supervisorAttendancePermissionMiddleware,
];

const attendanceRoutesArray: RouteProps[] = [
  {
    method: "post",
    path: "/check-in",
    handler: attendanceController.checkIn,
    validation: validation("checkInValidator"),
    middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
  },
  {
    method: "post",
    path: "/check-out",
    handler: attendanceController.checkOut,
    validation: validation("checkOutValidator"),
    middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
  },
  {
    method: "post",
    path: "/selfie-verification",
    handler: attendanceController.uploadSelfieVerification,
    validation: validation("selfieVerificationValidator"),
    middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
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
    middleware: manualEntryListMiddleware,
  },
  {
    method: "get",
    path: "/manual/detail",
    handler: manualEntryController.getManualEntryRequestDetail,
    middleware: manualEntryListMiddleware,
  },
  {
    method: "get",
    path: "/manual/shift-context",
    handler: manualEntryController.getManualEntryShiftContext,
    middleware: manualEntryListMiddleware,
  },
  {
    method: "post",
    path: "/manual/approve",
    handler: manualEntryController.approveManualEntryRequest,
    validation: validation("approveManualEntryRequestValidator"),
    middleware: manualEntryActionMiddleware,
  },
  {
    method: "post",
    path: "/manual/reject",
    handler: manualEntryController.rejectManualEntryRequest,
    validation: validation("rejectManualEntryRequestValidator"),
    middleware: manualEntryActionMiddleware,
  },
  {
    method: "post",
    path: "/manual/cancel",
    handler: manualEntryController.cancelManualEntryRequest,
    validation: validation("cancelManualEntryRequestValidator"),
    middleware: [JwtAuth([UserType.SITE_SUPERVISOR])],
  },
  {
    method: "post",
    path: "/manual/revoke-penalty",
    handler: manualEntryController.revokeManualEntryPenalty,
    validation: validation("revokeManualEntryPenaltyValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({
        [UserType.COMPANY_ROLE]: ["penalty_review"],
      }),
    ],
  },
  {
    method: "get",
    path: "/running",
    handler: attendanceController.getRunningAttendance,
    middleware: [JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR])],
  },
  {
    method: "delete",
    path: "/delete_attendance",
    handler: attendanceController.deleteAttendance,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR]),
      checkUserPermissionMiddleware(
        {
          [UserType.COMPANY_ROLE]: [...SUPERVISOR_ATTENDANCE_PERMISSIONS],
        },
        true
      ),
    ],
  },
];

const router = Router();
export default apiRouteHandler(attendanceRoutesArray, router, false);
