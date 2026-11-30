import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import feedbackController from "../../controllers/feedback/feedback.controller";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const feedbackRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-feedback",
        handler: feedbackController.createFeedback,
        validation: validation("feedbackValidator" as any),
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR,
                UserType.COMPANY,
                UserType.SUB_ADMIN,
                UserType.COMPANY_ROLE,
            ]),
        ],
    },
    {
        method: "get",
        path: "/get-feedbacks",
        handler: feedbackController.getFeedbacks,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
            ]),
            checkUserPermissionMiddleware( { [UserType.SUB_ADMIN]: ["feedback_list"], }, true ),
        ],
    },
];

const router = Router();
export default apiRouteHandler(feedbackRoutesArray, router, false);
