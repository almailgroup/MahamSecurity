import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import { UserType } from "../../utils/enum";
import JwtAuth from "../../middlewares/jwtAuth";
import attendanceController from "../../controllers/attendance/attendanceController";
import leaveController from "../../controllers/attendance/leaveController";

const leaveRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/apply-leave",
        handler: leaveController.applyLeave,
        validation: validation("leaveValidator"),
        middleware: [JwtAuth([UserType.GUARD])]
    },
    {
        method: "get",
        path: "/leave-list",
        handler: leaveController.getLeaveList,
        middleware: [JwtAuth([UserType.COMPANY, UserType.GUARD, UserType.SITES])]
    },
    // {
    //     method: "post",
    //     path: "/approve-leave",
    //     handler: leaveController.approveLeave,
    //     validation: validation("approveLeaveValidator"),
    //     middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
    // },
    // {
    //     method: "post",
    //     path: "/reject-leave",
    //     handler: leaveController.rejectLeave,
    //     validation: validation("rejectLeaveValidator"),
    //     middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
    // },
    {
        method: "post",
        path: "/update-leave-status",
        handler: leaveController.handleLeaveApproval,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])]
    },
    {
        method: "get",
        path: "/leave-details/:leaveId",
        handler: leaveController.getLeaveDetails,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    }
];

const router = Router();
export default apiRouteHandler(leaveRoutesArray, router, false); 