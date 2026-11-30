import { Router } from "express";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";
import newPayrollController from "../../controllers/payroll/newPayrollController";
import payrollController from "../../controllers/payroll/payrollController";

const payrollRoutes = [
  {
    method: "get",
    path: "/dashboard-summary",
    handler: newPayrollController.getPayrollDashboardSummary,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/monthly-summary",
    handler: newPayrollController.getMonthlyAttendanceSummary,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_summary"] }),
    ],
  },
  {
    method: "get",
    path: "/bulk-monthly-summary",
    handler: newPayrollController.getMonthlyAttendanceSummaryInBulk,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/guard-list",
    handler: newPayrollController.getPayrollGuardList,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  // {
  //   method: "post",
  //   path: "/release",
  //   handler: newPayrollController.releaseSalaryFromAttendance,
  //   validation: validation("payrollValidator"),
  //   middleware: [
  //     JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
  //     checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_summary"] })
  //   ],
  // },
  {
    method: "post",
    path: "/update-salary",
    handler: newPayrollController.updateSalary,
    validation: validation("updateSalaryValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/calculate-salary",
    handler: newPayrollController.calculateSalaryForGuards,
    validation: validation("calculateSalaryValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/release-bulk",
    handler: newPayrollController.releaseBulkSalary,
    validation: validation("ReleaseBulkSalaryValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/incomplete-task-penalties",
    handler: newPayrollController.getIncompleteTasksForSalaryRelease,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/incomplete-task-penalties/decide",
    handler: newPayrollController.decideIncompleteTaskPenalties,
    validation: validation("IncompleteTaskPenaltyDecisionsValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/send-payslip-email",
    handler: newPayrollController.sendPayslipEmail,
    validation: validation("ReleaseBulkSalaryValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/update-overtime-bonus",
    handler: newPayrollController.updateOvertimeAndBonus,
    validation: validation("updateOvertimeBonusValidator"),
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/",
    handler: newPayrollController.getSalaryList,
    middleware: [
      JwtAuth([UserType.GUARD, UserType.SITE_SUPERVISOR]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "get",
    path: "/download-salary-slip",
    handler: newPayrollController.downloadSalaryslip,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_summary"] }),
    ],
  },
  {
    method: "get",
    path: "/monthly-status",
    handler: newPayrollController.getPayrollMonthlyStatus,
    middleware: [
      JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
      checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
    ],
  },
  {
    method: "post",
    path: "/send-email-funcation",
    handler: payrollController.sendEmailFunction,
  },
];

const router = Router();
export default apiRouteHandler(payrollRoutes, router, false);
