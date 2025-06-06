import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import supportChatController from "../../controllers/supportTicket/supportChatController";
import { validation } from "../../utils/validations/validateRequest";


const supportTicketRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/create-ticket",
        handler: supportChatController.createTicket,
        validation: validation("createTicketValidator"),
        middleware: [JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])],
    },
    {
        method: "get",
        path: "/list-ticket",
        handler: supportChatController.listOfTicket,
        middleware: [JwtAuth([UserType.ADMIN,UserType.SUB_ADMIN,UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])],
    },
    {
        method: "get",
        path: "/ticket-details",
        handler: supportChatController.getTicketData,
        middleware: [JwtAuth([UserType.ADMIN,UserType.SUB_ADMIN,UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])],
    },
    {
        method: "post",
        path: "/send-message",
        handler: supportChatController.sendMessage,
        validation: validation("sendMessageValidator"),
        middleware: [JwtAuth([UserType.ADMIN,UserType.SUB_ADMIN,UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])],
    },
    {
        method: "get",
        path: "/chat-list",
        handler: supportChatController.chatListMessages,
        middleware: [JwtAuth([UserType.ADMIN,UserType.SUB_ADMIN,UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])],
    },
    {
        method: "delete",
        path: "/close-ticket",
        handler: supportChatController.closeTicket,
        middleware: [JwtAuth([UserType.ADMIN,UserType.SUB_ADMIN,UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])],
    },
]


const router = Router();
export default apiRouteHandler(supportTicketRoutesArray, router, false);
