import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import leavePolicyV2Controller from "../../controllers/leavePolicyV2/leavePolicyV2Controller";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const leavePolicyV2RoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-leave-policy-v2",
        handler: leavePolicyV2Controller.createPolicy,
        validation: validation("leavePolicyV2Validator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
    {
        method: "post",
        path: "/add-leave-type-v2",
        handler: leavePolicyV2Controller.createLeaveType,
        validation: validation("leaveTypeV2Validator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
    {
        method: "get",
        path: "/get-leave-policies-v2",
        handler: leavePolicyV2Controller.getPolicies,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/check-leave-year-type-v2",
        handler: leavePolicyV2Controller.checkLeaveYearType,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
    {
        method: "get",
        path: "/get-leave-policy-v2",
        handler: leavePolicyV2Controller.getPolicyById,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/get-leave-policy-by-id-v2",
        handler: leavePolicyV2Controller.getPolicyById,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/get-leave-types-v2",
        handler: leavePolicyV2Controller.getLeaveTypes,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "patch",
        path: "/update-leave-type-status-v2",
        handler: leavePolicyV2Controller.updateLeaveTypeStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(leavePolicyV2RoutesArray, router, false);
