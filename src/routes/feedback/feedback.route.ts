import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import { validation } from "../../utils/validations/validateRequest";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import feedbackController from "../../controllers/feedback/feedback.controller";

const feedbackRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/add-feedback",
        handler: feedbackController.createFeedback,
        validation: validation("feedbackValidator" as any),
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITES,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.SUPERVISOR,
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
                UserType.GUARD,
                UserType.SITES,
                UserType.COMPANY,
                UserType.SUPERVISOR,
            ]),
        ],
    },
    {
        method: "delete",
        path: "/delete-feedback",
        handler: feedbackController.deleteFeedback,
        middleware: [
            JwtAuth([
                UserType.GUARD,
                UserType.SITES,
                UserType.COMPANY,
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.SUPERVISOR,
            ]),
        ],
    },
];

const router = Router();
export default apiRouteHandler(feedbackRoutesArray, router, false);
