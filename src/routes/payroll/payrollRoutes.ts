import { Router } from "express";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import apiRouteHandler from "../../utils/handler/routehandler";
import payrollController from "../../controllers/payroll/payrollController";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const payrollRoutes = [
  {
    method: "get",
    path: "/dashboard-summary",
    handler: payrollController.getPayrollDashboardSummary,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/monthly-summary",
    handler: payrollController.getMonthlyAttendanceSummary,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_summary"] }),
    ],
  },
  {
    method: "get",
    path: "/bulk-monthly-summary",
    handler: payrollController.getMonthlyAttendanceSummaryInBulk,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/guard-list",
    handler: payrollController.getPayrollGuardList,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/release",
    handler: payrollController.releaseSalaryFromAttendance,
    validation: validation("payrollValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_summary"] }),
    ],
  },
  {
    method: "post",
    path: "/release-bulk",
    handler: payrollController.releaseBulkSalary,
    validation: validation("ReleaseBulkSalaryValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/send-payslip-email",
    handler: payrollController.sendPayslipEmail,
    validation: validation("ReleaseBulkSalaryValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/update-overtime-bonus",
    handler: payrollController.updateOvertimeAndBonus,
    validation: validation("updateOvertimeBonusValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/",
    handler: payrollController.getSalaryList,
    middleware: [
      JwtAuth([UserType.GUARD]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/download-salary-slip",
    handler: payrollController.downloadSalaryslip,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_summary"] }),
    ],
  },
  {
    method: "get",
    path: "/monthly-status",
    handler: payrollController.getPayrollMonthlyStatus,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
];

const router = Router();
export default apiRouteHandler(payrollRoutes, router, false);
