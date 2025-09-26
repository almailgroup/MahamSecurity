import { Server, Socket } from "socket.io";
import { t } from "../i18n/i18n";

export const supporChatHandler = (uId: string, io: Server, client: Socket) => {
    client.on("joinSupportChat", async (data) => {
        const { ticketId } = data;
        try {
            if (!ticketId) {
                client.emit("error", { message: t("support.ticket_id_required") });
                return;
            }
            client.join(ticketId);
        } catch (error) {
            client.emit("error", { message: t("auth.token_miss_match") });
        }
    });

    client.on("leaveSupportChat", async (data) => {
        const { ticketId } = data;
        try {
            if (!ticketId) {
                client.emit("error", { message: t("support.ticket_id_required") });
                return;
            }
            client.leave(ticketId);
        } catch (error) {
            client.emit("error", { message: t("auth.token_miss_match") });
        }
    });

}
