import { PushToken } from "../../models/pushTokenModel";
import { Notification, INotification } from "../../models/notificationModel";
import { NotificationType, UserType } from "../../utils/enum";
import mongoose from "mongoose";
import { userMap } from "../../socket/socketProvider";
import { io } from "../../server";

// Subscribe Notification Topic
export async function subscribeNotificationTopic(
    notificationTokens: any,
    topicName: any
): Promise<void> {
    const topic = topicName.toString();
    const registration_tokens = notificationTokens;
    try {
        // const response = await notification
        //     .messaging()
        //     .subscribeToTopic(registration_tokens, topic);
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
        // const response = await notification
        //     .messaging()
        //     .unsubscribeFromTopic(registration_tokens, topic);
    } catch (error) {
        console.error("Error unsubscribing from topic:", error);
    }
}

// Delete and UnSubscribe Notification Topic
export async function deleteAndUnsubscribeNotifcation(userId: any) {
    const findData = await PushToken.find({ userId: userId });

    let environment = process.env.NODE_ENV ?? '';
    if (environment == 'production') {
        const pushTokens = findData.map(data => data.pushToken);
        // if (pushTokens.length > 0) await unsubscribeNotificationTopic(pushTokens, userId);
        await PushToken.deleteMany({ userId: userId });
    }
}

interface CreateNotificationParams {
    userId: string | mongoose.ObjectId;
    senderId: string | mongoose.ObjectId;
    message: string;
    taskId?: string | mongoose.ObjectId;
    notificationType: NotificationType;
    userType: UserType;
    senderType: UserType;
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
