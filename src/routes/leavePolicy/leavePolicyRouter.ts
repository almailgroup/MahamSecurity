import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import leavePolicyController from "../../controllers/leavePolicy/leavePolicyController";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const leavePolicyRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-leave-policy1",
        handler: leavePolicyController.createLeavePolicy,
        validation: validation("leavePolicyValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_policy_list", "leave_policy_upsert"] }),
        ],
    },
    {
        method: "get",
        path: "/get-leave-policy1",
        handler: leavePolicyController.getLeavePolicy,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.COMPANY_ROLE, UserType.GUARD]),
            checkUserPermissionMiddleware({ [UserType.COMPANY_ROLE]: ["leave_policy_list"] }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(leavePolicyRoutesArray, router, false);
