import { Server, Socket } from "socket.io";

export const supporChatHandler = (uId: string, io: Server, client: Socket) => {
    client.on("joinSupportChat", async (data) => {
        const { ticketId } = data;
        try {
            if (!ticketId) {
                client.emit("error", { message: "AppString.ticket_id_required" });
                return;
            }
            client.join(ticketId);
        } catch (error) {
            client.emit("error", { message: "AppString.token_miss_match" });
        }
    });

    client.on("leaveSupportChat", async (data) => {
        const { ticketId } = data;
        try {
            if (!ticketId) {
                client.emit("error", { message: "AppString.ticket_id_required" });
                return;
            }
            client.leave(ticketId);
        } catch (error) {
            client.emit("error", { message: "AppString.token_miss_match" });
        }
    });
};
