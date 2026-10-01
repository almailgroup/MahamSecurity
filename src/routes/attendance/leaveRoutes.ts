import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import leaveController from "../../controllers/attendance/leaveController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const leaveRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/apply-leave",
        handler: leaveController.applyLeave,
        validation: validation("leaveValidator"),
        middleware: [JwtAuth([UserType.GUARD, UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITES])],
    },
    {
        method: "get",
        path: "/leave-list",
        handler: leaveController.getLeaveList,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.GUARD, UserType.SITES, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_list", "payroll_release"] }),
        ],
    },
    {
        method: "get",
        path: "/export",
        handler: leaveController.exportLeaveList,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.GUARD, UserType.SITES, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_list", "payroll_release"] }),
        ],
    },
    {
        method: "post",
        path: "/update-leave-status",
        handler: leaveController.handleLeaveApproval,
        validation: validation("approveLeaveValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_status_update"] }),
        ],
    },
    {
        method: "post",
        path: "/bulk-update-leave-status",
        handler: leaveController.bulkLeaveApproval,
        validation: validation("bulkApproveLeaveValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]), checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_status_update"] })],
    },
    {
        method: "get",
        path: "/leave-details/:leaveId",
        handler: leaveController.getLeaveDetails,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_view"] }),
        ],
    },
    {
        method: "put",
        path: "/:leaveId/cancel",
        handler: leaveController.cancelLeaveHandler,
        validation: validation("leaveCancelValidator"),
        middleware: [
            JwtAuth([UserType.GUARD, UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_list", "leave_update"] }),
        ],
    },
    {
        method: "get",
        path: "/get-site-leave-list",
        handler: leaveController.getSiteLeaveList,
        middleware: [JwtAuth([UserType.SITES])],
    },
];

const router = Router();
export default apiRouteHandler(leaveRoutesArray, router, false);
