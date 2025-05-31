import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import payrollSettingController from "../../controllers/payroll/payrollSettingController";

const payrollSettingRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/create-payroll-setting",
        handler: payrollSettingController.createPayrollSetting,
        validation: validation("payrollSettingValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/payroll-settings-list",
        handler: payrollSettingController.getAllPayrollSettings,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/get-payroll-setting",
        handler: payrollSettingController.getPayrollSettingById,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "put",
        path: "/update-payroll-setting",
        handler: payrollSettingController.updatePayrollSetting,
        validation: validation("updatePayrollSettingValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
];

const router = Router();
export default apiRouteHandler(payrollSettingRoutesArray, router, false);
