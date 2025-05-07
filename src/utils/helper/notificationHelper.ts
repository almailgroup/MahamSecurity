import { PushToken } from "../../models/pushTokenModel";
import notification from "../firebase/firebaseConfig";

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

