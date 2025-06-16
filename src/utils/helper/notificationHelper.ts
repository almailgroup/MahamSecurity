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
    type: NotificationType;
    title: string;
    message: string;
    taskId?: string | mongoose.ObjectId;
    notificationType: NotificationType;
    userType: UserType;
    senderType: UserType;
}

// Create notification
async function createNotification({
    userId,
    senderId,
    type,
    title,
    message,
    taskId,
    notificationType,
    userType,
    senderType
}: CreateNotificationParams): Promise<INotification> {
    try {
        const notification = new Notification({
            userId,
            senderId,
            type,
            title,
            message,
            taskId,
            notificationType,
            isRead: false,
            isDeleted: 0,
            userType,
            senderType,
        });

        await notification.save();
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

export const sendTaskStatusNotification = async ({
    recipientId,
    senderId,
    taskTitle,
    taskMongoId,
    status,
    userType,
}: {
    recipientId: string;
    senderId: string;
    taskTitle: string;
    taskMongoId: string;
    status: number;
    userType: UserType;
}) => {
    const statusText =
        status === 1
            ? "Pending"
            : status === 2
                ? "In Progress"
                : status === 3
                    ? "Completed"
                    : "Canceled";

    await createNotification({
        userId: recipientId,
        senderId,
        type: NotificationType.TASK_STATUS_UPDATE,
        title: "Task Status Updated",
        message: `Task ${taskTitle} status has been updated to ${statusText}`,
        taskId: taskMongoId,
        notificationType: NotificationType.TASK_STATUS_UPDATE,
        userType,
        senderType: UserType.GUARD,
    });

    await emitNotificationCount(recipientId);
};

export const sendTaskAssignedToGuardNotification = async ({
    recipientId,
    senderId,
    taskTitle,
    taskMongoId,
    userType,
    senderType
}: {
    recipientId: string;
    senderId: string;
    taskTitle: string;
    taskMongoId: string;
    userType: UserType;
    senderType: UserType;
}) => {
    await createNotification({
        userId: recipientId,
        senderId,
        type: NotificationType.TASK_ASSIGNED,
        title: "New Task Assignment",
        message: `You have been assigned a new task: ${taskTitle}`,
        taskId: taskMongoId,
        notificationType: NotificationType.TASK_ASSIGNED,
        userType,
        senderType,
    });

    await emitNotificationCount(recipientId);
};

export const sendTaskAssignedToSiteNotification = async ({
    recipientId,
    senderId,
    taskTitle,
    taskMongoId,
    guardName,
    userType,
    senderType
}: {
    recipientId: string;
    senderId: string;
    taskTitle: string;
    taskMongoId: string;
    guardName: string;
    userType: UserType;
    senderType: UserType;
}) => {
    await createNotification({
        userId: recipientId,
        senderId,
        type: NotificationType.TASK_ASSIGNED,
        title: "New Task Assigned",
        message: `A new task ${taskTitle} has been assigned to guard ${guardName}`,
        taskId: taskMongoId,
        notificationType: NotificationType.TASK_ASSIGNED,
        userType,
        senderType,
    });

    await emitNotificationCount(recipientId);
};
