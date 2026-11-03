import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
// import { validation } from "../../utils/validations/validateRequest";
// import JwtAuth from "../../middlewares/jwtAuth";
// import { UserType } from "../../utils/enum";
// import leaveSettingController from "../../controllers/leaveSetting/leaveSettingController";
// import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

/*
 * Legacy annual leave settings routes (annualPaidLeave, annualCompOffsLeave, annualFloaterLeave)
 * disabled — leave balances are managed via company leave policy per guard.
 */
const leaveSettingRoutesArray: RouteProps[] = [
    // {
    //     method: "post",
    //     path: "/add-leave-setting",
    //     handler: leaveSettingController.createLeaveSetting,
    //     validation: validation("leaveSettingValidator"),
    //     middleware: [
    //         JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
    //         checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_setting_view", "leave_setting_update"] }),
    //     ],
    // },
    // {
    //     method: "get",
    //     path: "/get-leave-setting",
    //     handler: leaveSettingController.getLeaveSetting,
    //     middleware: [
    //         JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD]),
    //         checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_setting_view"] }),
    //     ],
    // },
];

const router = Router();
export default apiRouteHandler(leaveSettingRoutesArray, router, false);
