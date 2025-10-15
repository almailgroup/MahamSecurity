import mongoose from "mongoose";
import { userMap } from "../../socket/socketProvider";
import { getUnreadNotificationCount } from "./notificationHelper";
import { io } from "../../server";

export async function emitNotificationToUser({
    userId,
    type,
    payload = {},
}: {
    userId: string;
    type: "new" | "read" | "readAll" | "delete" | "deleteAll" | "count";
    payload?: any;
}) {
    const count = await getUnreadNotificationCount(userId);
    const userClients = userMap.get(new mongoose.Types.ObjectId(userId).toString());

    if (!userClients) return;

    userClients.forEach((data: any) => {
        const socketClientID = data?.client_id;
        const socket = io.sockets.sockets.get(socketClientID);
        if (!socket) return;

        // Always send updated count
        socket.emit("notificationCount", { count });

        // Emit based on type
        socket.emit("notification", {
            type: type,
            data: payload,
        });
    });
}

export async function emitForceLogout(userId: string, reason = "Account deactivated") {
    const userClients = userMap.get(userId.toString());
    if (userClients) {
        userClients.forEach((data: any) => {
            const socketClientID = data?.client_id;
            if (socketClientID) {
                const socket = io.sockets.sockets.get(socketClientID);
                if (socket) {
                    socket.emit("forceLogout", { reason });
                }
            }
        });
    }
}

export async function emitRoleUpdated(userId: string) {
    const userClients = userMap.get(userId.toString());
    if (userClients) {
        userClients.forEach((data: any) => {
            const socketClientID = data?.client_id;
            if (socketClientID) {
                const socket = io.sockets.sockets.get(socketClientID);
                if (socket) {
                    socket.emit("roleUpdated", {});
                }
            }
        });
    }
}
