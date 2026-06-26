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
        path: "/add-update-feedback",
        handler: feedbackController.createAndUpdateFeedback,
        validation: validation("feedbackValidator" as any),
        middleware: [JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.ADMIN])],
    },
    {
        method: "get",
        path: "/get-feedbacks",
        handler: feedbackController.getFeedbacks,
        middleware: [JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.ADMIN])],
    },
    {
        method: "delete",
        path: "/delete-feedback",
        handler: feedbackController.deleteFeedback,
        middleware: [JwtAuth([UserType.GUARD, UserType.SITES, UserType.COMPANY, UserType.ADMIN])],
    }
];

const router = Router();
export default apiRouteHandler(feedbackRoutesArray, router, false);
