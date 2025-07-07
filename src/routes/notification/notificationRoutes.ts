import { Router } from "express";
import JwtAuth from "../../middlewares/jwtAuth";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import notificationController from "../../controllers/notification/notificationController";
import { UserType } from "../../utils/enum";
import { validation } from "../../utils/validations/validateRequest";

const notificationRoutesArray: RouteProps[] = [
    {
        method: 'get',
        path: '/list',
        handler: notificationController.notificationList,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    },
    {
        method: 'put',
        path: '/read',
        handler: notificationController.readNotification,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    },
    {
        method: 'put',
        path: '/read-all',
        handler: notificationController.readAllNotification,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    },
    {
        method: 'delete',
        path: '/delete',
        handler: notificationController.deleteNotification,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    },
    {
        method: 'delete',
        path: '/delete-all',
        handler: notificationController.deleteAllNotification,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    },
    {
        method: 'post',
        path: '/push-token',
        handler: notificationController.addPushToken,
        // validation: validation('pushtokenValidator'),
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])]
    },
]

const router = Router()
export default apiRouteHandler(notificationRoutesArray, router, false)