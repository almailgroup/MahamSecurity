import mongoose from "mongoose";
import { userMap } from "../../socket/socketProvider";
import { getUnreadNotificationCount } from "./notificationHelper";
import { io } from "../../server";
import { User } from "../../models/userModel";
import { UserType } from "../enum";
import { sos } from "../../models/sosModel";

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

export async function emitSosUpdate(userIds: string[], payload: any) {
    userIds.forEach(userId => {
        const userClients = userMap.get(userId.toString());
        if (userClients) {
            userClients.forEach((data: any) => {
                const socketClientID = data?.client_id;
                if (socketClientID) {
                    const socket = io.sockets.sockets.get(socketClientID);
                    if (socket) {
                        socket.emit("sosAlert", payload);
                    }
                }
            });
        }
    });
}
export async function pushActiveSosAlerts(userId: string, socket: any) {
    try {
        const currentUser = await User.findById(userId);
        if (currentUser) {
            const userType = currentUser.userType;
            let matchCondition: any = {};
            if (userType === UserType.COMPANY) {
                matchCondition.companyId = new mongoose.Types.ObjectId(currentUser._id.toString());
            } else if (userType === UserType.SITES) {
                matchCondition.siteId = new mongoose.Types.ObjectId(currentUser._id.toString());
            } else if (userType === UserType.SUPERVISOR) {
                matchCondition.companyId = new mongoose.Types.ObjectId(currentUser.companyId?.toString());
            } else if (userType === UserType.GUARD) {
                matchCondition.companyId = new mongoose.Types.ObjectId(currentUser.companyId?.toString());
            }

            const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
            matchCondition.createdAt = { $gte: tenMinutesAgo };

            const activeSosData = await sos.aggregate([
                { $match: matchCondition },
                {
                    $lookup: {
                        from: "users",
                        localField: "userId",
                        foreignField: "_id",
                        pipeline: [
                            { $project: { _id: 1, name: 1, profileImage: 1, userType: 1 } },
                        ],
                        as: "sender",
                    },
                },
                { $unwind: { path: "$sender", preserveNullAndEmptyArrays: true } },
                { $sort: { createdAt: -1 } },
            ]);
            console.log(activeSosData?.length, "activeSosData");

            if (activeSosData && activeSosData.length > 0) {
                activeSosData.forEach((sosEntry: any) => {
                    socket.emit("sosAlert", { type: "new", data: sosEntry });
                });
            }
        }
    } catch (error) {
        console.error("Error fetching active SOS on connect:", error);
    }
}
