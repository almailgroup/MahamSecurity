import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import supportChatController from "../../controllers/supportTicket/supportChatController";
import { validation } from "../../utils/validations/validateRequest";
import { checkUserPermissionMiddleware } from "../../middlewares/userPermission";

const supportTicketRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/create-ticket",
        handler: supportChatController.createTicket,
        validation: validation("createTicketValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.SUPERVISOR]: ["supervisor_support_ticket_list", "supervisor_support_ticket_add"] }),
        ],
    },
    {
        method: "get",
        path: "/list-ticket",
        handler: supportChatController.listOfTicket,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_support_ticket_list"], [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"] }),
        ],
    },
    {
        method: "get",
        path: "/ticket-details",
        handler: supportChatController.getTicketData,
        middleware: [JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES])],
    },
    {
        method: "post",
        path: "/send-message",
        handler: supportChatController.sendMessage,
        validation: validation("sendMessageValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_send_message"],
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list", "supervisor_support_ticket_send_message"],
            }),
        ],
    },
    {
        method: "get",
        path: "/chat-list",
        handler: supportChatController.chatListMessages,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat"],
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list", "supervisor_support_ticket_view_chat"],
            }),
        ],
    },
    {
        method: "delete",
        path: "/close-ticket",
        handler: supportChatController.closeTicket,
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_close"],
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list", "supervisor_support_ticket_close"],
            }),
        ],
    },
    {
        method: "get",
        path: "/roles-list",
        handler: supportChatController.listCompanyRoles,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES]),
        ],
    },
    {
        method: "get",
        path: "/assignment-sites",
        handler: supportChatController.listAssignmentSites,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/guard-default-site",
        handler: supportChatController.getGuardDefaultSite,
        middleware: [JwtAuth([UserType.COMPANY])],
    },
    {
        method: "post",
        path: "/approve-ticket",
        handler: supportChatController.approveTicket,
        validation: validation("approveTicketValidator"),
        middleware: [JwtAuth([UserType.COMPANY])],
    },
    {
        method: "post",
        path: "/reject-ticket",
        handler: supportChatController.rejectTicket,
        validation: validation("rejectTicketValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"],
            }),
        ],
    },
    {
        method: "post",
        path: "/assign-ticket",
        handler: supportChatController.assignTicket,
        validation: validation("assignTicketValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"],
            }),
        ],
    },
    {
        method: "get",
        path: "/escalation-history",
        handler: supportChatController.getEscalationHistory,
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR, UserType.GUARD, UserType.SITES]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"],
            }),
        ],
    },
    {
        method: "post",
        path: "/resolve-ticket",
        handler: supportChatController.resolveTicket,
        validation: validation("resolveTicketValidator"),
        middleware: [
            JwtAuth([UserType.COMPANY, UserType.SUPERVISOR]),
            checkUserPermissionMiddleware({
                [UserType.SUPERVISOR]: ["supervisor_support_ticket_list"],
            }),
        ],
    },
];

const router = Router();
export default apiRouteHandler(supportTicketRoutesArray, router, false);
