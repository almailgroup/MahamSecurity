import { PushToken } from "../../models/pushTokenModel";
import { Notification, INotification } from "../../models/notificationModel";
import { NotificationType, UserType } from "../../utils/enum";
import mongoose from "mongoose";
import { userMap } from "../../socket/socketProvider";
import { io } from "../../server";
import notification from "../firebase/firebaseConfig";

export async function firebaseNotification(
    title: string,
    body: string,
    data: any,
    userId: string
) {
    const newData = data?.toObject?.() ?? data;
    const formattedData = flattenAndStringify(newData);
    const message = {
        notification: {
            title: title,
            body: body,
        },
        data: formattedData,
        topic: userId.toString(),
    };
    try {
        const response = await notification.messaging().send(message);
        return { message: "Notification sent successfully", response };
    } catch (error) {
        console.error("Error in send notification :", error);
        // throw error;
    }
}

function flattenAndStringify(obj: any, prefix = ''): Record<string, string> {
    const result: Record<string, string> = {};

    for (const key in obj) {
        if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;

        const value = obj[key];
        const prefixedKey = prefix ? `${prefix}.${key}` : key;

        if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            Object.assign(result, flattenAndStringify(value, prefixedKey));
        } else {
            result[prefixedKey] = String(value);
        }
    }

    return result;
}

// Subscribe Notification Topic
export async function subscribeNotificationTopic(
    notificationTokens: any,
    topicName: any
): Promise<void> {
    const topic = topicName.toString();
    const registration_tokens = notificationTokens;
    try {
        const response = await notification
            .messaging()
            .subscribeToTopic(registration_tokens, topic);
    } catch (error) {
        console.error("Error subscribing to topic:", error);
    }
}

// UnSubscribe Notification Topic
export async function unsubscribeNotificationTopic(
    notificationTokens: any,
    topicName: any
): Promise<void> {
    const topic = topicName.toString();
    const registration_tokens = notificationTokens;
    try {
        const response = await notification
            .messaging()
            .unsubscribeFromTopic(registration_tokens, topic);
    } catch (error) {
        console.error("Error unsubscribing from topic:", error);
    }
}

// Delete and UnSubscribe Notification Topic
export async function deleteAndUnsubscribeNotifcation(userId: any, deviceId: string) {
    const findData = await PushToken.find({ userId: userId, deviceId });
    const pushTokens = findData.map(data => data.pushToken);
    if (pushTokens.length > 0) await unsubscribeNotificationTopic(pushTokens, userId);
    await PushToken.deleteMany({ userId: userId,deviceId });
}

// Create and Subscribe Notification Topic
export async function createAndSubscribeNotification(userId: any, pushToken: string, deviceId: string) {
    await PushToken.deleteMany({ userId, deviceId })
    await PushToken.create({ userId, pushToken, deviceId });
    await subscribeNotificationTopic([pushToken], userId)
}

interface CreateNotificationParams {
    userId: string | mongoose.ObjectId;
    senderId: string | mongoose.ObjectId;
    message: string;
    taskId?: string | mongoose.ObjectId;
    notificationType: NotificationType;
    userType: UserType;
    senderType: UserType;
    taskStatus: number;
    address?: object;
    location?: object
}

// Create notification
export async function createNotification({
    userId,
    senderId,
    message,
    taskId,
    notificationType,
    userType,
    senderType,
    taskStatus,
    address,
    location,
}: CreateNotificationParams): Promise<INotification> {
    try {
        const notification = new Notification({
            userId,
            senderId,
            message,
            taskId,
            notificationType,
            isRead: false,
            isDeleted: 0,
            userType,
            senderType,
            taskStatus,
            ...(address && { address }),
            ...(location && { location }),
        });

        await notification.save();
        await emitNotificationCount(userId.toString());
        return notification;
    } catch (error) {
        console.error("Error creating notification:", error);
        throw error;
    }
}


export async function getUnreadNotificationCount(userId: string) {
    return await Notification.countDocuments({ userId, isRead: false });
}

export async function emitNotificationCount(userId: string) {
    let count: any = await getUnreadNotificationCount(userId);
    const userClients = userMap.get((new mongoose.Types.ObjectId(userId)).toString());
    if (userClients) {
        userClients.forEach((data: any) => {
            const socketClientID = data?.client_id;
            if (socketClientID) {
                const socket = io.sockets.sockets.get(socketClientID);
                if (socket) {
                    socket.emit("notificationCount", { count });
                    socket.emit("notification", {});
                }
            }
        });
    }
}
