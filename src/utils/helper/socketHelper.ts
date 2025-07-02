import mongoose from "mongoose";
import { userMap } from "../../socket/socketProvider";
import { getUnreadNotificationCount } from "./notificationHelper";
import { io } from "../../server";

export async function emitNotificationCount(userId: string, emitUpdate = false) {
    let count: any = await getUnreadNotificationCount(userId);
    const userClients = userMap.get((new mongoose.Types.ObjectId(userId)).toString());
    if (userClients) {
        userClients.forEach((data: any) => {
            const socketClientID = data?.client_id;
            if (socketClientID) {
                const socket = io.sockets.sockets.get(socketClientID);
                if (socket) {
                    socket.emit("notificationCount", { count });
                    if (emitUpdate) {
                        socket.emit("notification", {});
                    }
                }
            }
        });
    }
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