import { Router } from "express";
import { RouteProps } from "../../utils/interface/common";
import apiRouteHandler from "../../utils/handler/routehandler";
import JwtAuth from "../../middlewares/jwtAuth";
import { UserType } from "../../utils/enum";
import supportChatController from "../../controllers/supportTicket/supportChatController";
import { validation } from "../../utils/validations/validateRequest";
import {
    checkUserPermissionMiddleware,
    checkSupervisorManagedSupportTicketPermission,
} from "../../middlewares/userPermission";

const supportTicketRoutesArray: RouteProps[] = [
    {
        method: "post",
        path: "/create-ticket",
        handler: supportChatController.createTicket,
        validation: validation("createTicketValidator"),
        middleware: [
            JwtAuth([
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
        ],
    },
    {
        method: "get",
        path: "/list-ticket",
        handler: supportChatController.listOfTicket,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({ [UserType.SUB_ADMIN]: ["admin_support_ticket_list"] }),
            checkSupervisorManagedSupportTicketPermission(["supervisor_support_ticket_list"]),
        ],
    },
    {
        method: "get",
        path: "/ticket-details",
        handler: supportChatController.getTicketData,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkSupervisorManagedSupportTicketPermission([
                "supervisor_support_ticket_list",
                "supervisor_support_ticket_view_chat",
            ]),
        ],
    },
    {
        method: "post",
        path: "/send-message",
        handler: supportChatController.sendMessage,
        validation: validation("sendMessageValidator"),
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_send_message"],
            }),
            checkSupervisorManagedSupportTicketPermission([
                "supervisor_support_ticket_list",
                "supervisor_support_ticket_view_chat",
                "supervisor_support_ticket_send_message",
            ]),
        ],
    },
    {
        method: "get",
        path: "/chat-list",
        handler: supportChatController.chatListMessages,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat"],
            }),
            checkSupervisorManagedSupportTicketPermission([
                "supervisor_support_ticket_list",
                "supervisor_support_ticket_view_chat",
            ]),
        ],
    },
    {
        method: "delete",
        path: "/close-ticket",
        handler: supportChatController.closeTicket,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list", "admin_support_ticket_view_chat", "admin_support_ticket_close"],
            }),
            checkSupervisorManagedSupportTicketPermission([
                "supervisor_support_ticket_list",
                "supervisor_support_ticket_view_chat",
                "supervisor_support_ticket_close",
            ]),
        ],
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
        path: "/assign-ticket",
        handler: supportChatController.assignTicket,
        validation: validation("assignTicketValidator"),
        middleware: [
            JwtAuth([UserType.ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE]),
            checkSupervisorManagedSupportTicketPermission(["supervisor_support_ticket_list"]),
        ],
    },
    {
        method: "get",
        path: "/escalation-history",
        handler: supportChatController.getEscalationHistory,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.GUARD,
                UserType.SITE_MANAGEMENT,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list"],
            }),
            checkSupervisorManagedSupportTicketPermission(["supervisor_support_ticket_list"]),
        ],
    },
    {
        method: "get",
        path: "/export-ticket",
        handler: supportChatController.exportSupportTickets,
        middleware: [
            JwtAuth([
                UserType.ADMIN,
                UserType.SUB_ADMIN,
                UserType.COMPANY,
                UserType.COMPANY_ROLE,
                UserType.SITE_SUPERVISOR,
            ]),
            checkUserPermissionMiddleware({
                [UserType.SUB_ADMIN]: ["admin_support_ticket_list"],
            }),
            checkSupervisorManagedSupportTicketPermission(["supervisor_support_ticket_list"]),
        ],
    },
];

const router = Router();
export default apiRouteHandler(supportTicketRoutesArray, router, false);
