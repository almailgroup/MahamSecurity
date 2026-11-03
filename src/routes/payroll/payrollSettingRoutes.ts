import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import payrollSettingController from "../../controllers/payroll/payrollSettingController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const payrollSettingRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/create",
        handler: payrollSettingController.createPayrollSetting,
        validation: validation("payrollSettingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_setting_add"] }),
        ],
    },
    {
        method: "get",
        path: "/list",
        handler: payrollSettingController.getAllPayrollSettings,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list"] }),
        ],
    },
    {
        method: "get",
        path: "/get",
        handler: payrollSettingController.getPayrollSettingById,
        middleware: [JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE])],
    },
    {
        method: "put",
        path: "/update",
        handler: payrollSettingController.updatePayrollSetting,
        validation: validation("updatePayrollSettingValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_setting_update"] }),
        ],
    },
    {
        method: "put",
        path: "/update-multiple-bank-details",
        handler: payrollSettingController.updateMultipleBankDetails,
        validation: validation("updateMultipleBankDetailsValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["payroll_setting_list", "payroll_release"] }),
        ],
    },
    {
        method: "get",
        path: "/date-limit/:guardId",
        handler: payrollSettingController.getPayrollSettingDateLimit,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
        ],
    },
    {
        method: "get",
        path: "/history",
        handler: payrollSettingController.getPayrollSalaryHistory,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({
                [UserType.COMPANY_ROLE]: ["payroll_setting_history_list"],
                [UserType.SUB_ADMIN]: ["employee_salary_history_view"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(payrollSettingRoutesArray, router, false);
