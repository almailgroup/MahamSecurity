import mongoose from "mongoose";
import { Socket } from "socket.io";
import { userMap } from "../../socket/socketProvider";
import { getUnreadNotificationCount } from "./notificationHelper";
import { io } from "../../server";
import { User } from "../../models/userModel";
import { UserType } from "../enum";
import { sos } from "../../models/sosModel";
import { getSiteSupervisorAssignedSiteIds } from "./siteSupervisorHelper";

/**
 * Emit a notification event directly on a known socket instance.
 * Use this at create time when you already have the socket reference
 * (e.g. inside socketProvider or any handler that receives the Socket object).
 *
 * This avoids the userMap lookup entirely and is safe to call before the
 * user has been added to the map.
 */
export async function emitNotificationToSocket({
    socket,
    userId,
    type,
    payload = {},
}: {
    socket: Socket;
    userId: string;
    type: "new" | "read" | "readAll" | "delete" | "deleteAll" | "count";
    payload?: any;
}) {
    const count = await getUnreadNotificationCount(userId);
    socket.emit("notificationCount", { count });
    socket.emit("notification", { type, data: payload });
}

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

/**
 * Emit a news update to all connected clients.
 *
 * Strategy:
 *  - If companyId is present → emit to that company's connected sockets only.
 *  - If companyId is null (Admin-created news) → broadcast to every connected socket.
 */
export async function emitNewsUpdate({
    action,
    companyId,
    news,
}: {
    action: "created" | "updated" | "deleted";
    companyId: string | null;
    news: any;
}) {
    const payload = { action, data: news };

    if (companyId) {
        // Target specific company sockets
        const userClients = userMap.get(companyId.toString());
        if (userClients) {
            userClients.forEach((data: any) => {
                const socket = io.sockets.sockets.get(data?.client_id);
                if (socket) socket.emit("newsUpdate", payload);
            });
        }
    } else {
        // Admin news → broadcast to all connected sockets
        io.sockets.sockets.forEach((socket) => {
            socket.emit("newsUpdate", payload);
        });
    }
}

/**
 * Emit a real-time announcement event to specific recipient user IDs.
 *
 * Strategy:
 *  - action "created"       → new announcement, push to all resolved recipients
 *  - action "updated"       → announcement edited, push to same recipients
 *  - action "deleted"       → announcement removed
 *  - action "statusChanged" → announcement activated / deactivated
 *
 * Each recipient gets a "announcementUpdate" socket event with { action, data }.
 */
export async function emitAnnouncementUpdate({
    action,
    recipientIds,
    announcement,
}: {
    action: "created" | "updated" | "deleted" | "statusChanged";
    recipientIds: string[];
    announcement: any;
}) {
    const payload = { action, data: announcement };

    for (const userId of recipientIds) {
        const userClients = userMap.get(userId.toString());
        if (!userClients) continue;
        userClients.forEach((data: any) => {
            const socket = io.sockets.sockets.get(data?.client_id);
            if (socket) socket.emit("announcementUpdate", payload);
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
            } else if (userType === UserType.SITE_MANAGEMENT) {
                matchCondition.siteManagementId = new mongoose.Types.ObjectId(
                    currentUser._id.toString()
                );
            } else if (userType === UserType.SITE_SUPERVISOR) {
                const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
                    currentUser._id,
                    currentUser.companyId
                );
                matchCondition.$or = [
                    {
                        siteSupervisorId: new mongoose.Types.ObjectId(
                            currentUser._id.toString()
                        ),
                    },
                    ...(assignedSiteIds.length > 0
                        ? [{ siteManagementId: { $in: assignedSiteIds } }]
                        : []),
                ];
            } else if (userType === UserType.COMPANY_ROLE) {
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
