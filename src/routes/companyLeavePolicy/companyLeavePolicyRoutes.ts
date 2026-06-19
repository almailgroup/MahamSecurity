import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import companyLeavePolicyController from "../../controllers/companyLeavePolicy/companyLeavePolicyController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const companyLeavePolicyRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/company-add-leave-policy",
        handler: companyLeavePolicyController.createPolicy,
        validation: validation("companyLeavePolicyValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
    {
        method: "post",
        path: "/company-add-leave-type",
        handler: companyLeavePolicyController.createLeaveType,
        validation: validation("companyLeaveTypeValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
    {
        method: "get",
        path: "/company-get-leave-policies",
        handler: companyLeavePolicyController.getPolicies,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/company-check-leave-year-type",
        handler: companyLeavePolicyController.checkLeaveYearType,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
    {
        method: "get",
        path: "/company-get-leave-policy",
        handler: companyLeavePolicyController.getPolicyById,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/company-get-leave-policy-by-id",
        handler: companyLeavePolicyController.getPolicyById,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/company-get-leave-types",
        handler: companyLeavePolicyController.getLeaveTypes,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list"],
            }),
        ],
    },
    {
        method: "patch",
        path: "/company-update-leave-type-status",
        handler: companyLeavePolicyController.updateLeaveTypeStatus,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["leave_policy_list", "leave_policy_upsert"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(companyLeavePolicyRoutesArray, router, false);
