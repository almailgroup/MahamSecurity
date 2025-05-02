import { Server, Socket } from "socket.io";

export const supporChatHandler = (io: Server, client: Socket) => {
    // client.on("joinSupportChat", async (data) => {
    //     const { ticketId } = data;
    //     client.join(ticketId);
    // });

    // client.on("leaveSupportChat", async (data) => {
    //     const { ticketId } = data;
    //     client.leave(ticketId);
    // });

}
