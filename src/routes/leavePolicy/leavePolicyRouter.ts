import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import leavePolicyController from "../../controllers/leavePolicy/leavePolicyController";


const leavePolicyRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-leave-policy",
        handler: leavePolicyController.createLeavePolicy,
        validation: validation("leavePolicyValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR])],
    },
    {
        method: "get",
        path: "/get-leave-policy",
        handler: leavePolicyController.getLeavePolicy,
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD])],
    }
]


const router = Router();
export default apiRouteHandler(leavePolicyRoutesArray, router, false);
