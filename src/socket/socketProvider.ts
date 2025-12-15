import { Server, Socket } from "socket.io";
import { UserClient } from "../utils/interface/socket";
import { supporChatHandler } from "./supporChatHandler";
import { getUnreadNotificationCount } from "../utils/helper/notificationHelper";
const userMap = new Map<string, UserClient[]>();

function addClientToUserMap(uId: string, clientId: string) {
    if (!userMap.has(uId)) {
        userMap.set(uId, []);
    }
    userMap.get(uId)?.push({ client_id: clientId });
}

function removeClientFromUserMap(uId: string, clientId: string) {
    if (userMap.has(uId)) {
        const clients = userMap.get(uId);
        if (clients) {
            const updatedClients = clients.filter((client) => client.client_id !== clientId);
            if (updatedClients.length > 0) {
                userMap.set(uId, updatedClients);
            } else {
                userMap.delete(uId);
            }
        }
    }
}

async function socketProvider(io: Server, client: Socket, userId: string) {
    console.log("CONNECTION SOCKET🚀💥🔴", client.id);
    const socket = io.sockets.sockets.get(client.id);
    let uId = userId ?? "0";
    if (uId && uId != "0") {
        addClientToUserMap(uId, client.id);
    }
    if (socket) {
        let count: any = await getUnreadNotificationCount(userId);
        socket.emit("notificationCount", { count });
    }
    client.on("error", (err) => {
        if (err && err.message === "unauthorized event") {
            client.disconnect();
        }
    });

    client.on("disconnect", (reason, details) => {
        console.log(`${client.id} user disconnect `);
        removeClientFromUserMap(uId, client.id);
    });

    supporChatHandler(uId, io, client);
}

export { socketProvider, userMap };
