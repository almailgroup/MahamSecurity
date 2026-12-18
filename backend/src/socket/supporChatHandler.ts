import { Server, Socket } from "socket.io";
import { t } from "../i18n/i18n";
import { canJoinSupportTicketRoom } from "../controllers/supportTicket/supportChatController";

export const supporChatHandler = (uId: string, io: Server, client: Socket) => {
    client.on("joinSupportChat", async (data) => {
        const ticketId = data?.ticketId;
        try {
            if (!ticketId) {
                client.emit("error", { message: t("support.ticket_id_required") });
                return;
            }
            // Only people who may read this ticket's chat may receive its live messages.
            // Before, any signed-in user could join any room by name.
            const allowed = await canJoinSupportTicketRoom(
                { _id: uId, userType: client.data.userType },
                ticketId
            );
            if (!allowed) {
                client.emit("error", { message: t("support.Ticket_not_found") });
                return;
            }
            client.join(String(ticketId));
        } catch (error) {
            client.emit("error", { message: t("auth.token_miss_match") });
        }
    });

    client.on("leaveSupportChat", async (data) => {
        const ticketId = data?.ticketId;
        try {
            if (!ticketId) {
                client.emit("error", { message: t("support.ticket_id_required") });
                return;
            }
            client.leave(String(ticketId));
        } catch (error) {
            client.emit("error", { message: t("auth.token_miss_match") });
        }
    });
};
