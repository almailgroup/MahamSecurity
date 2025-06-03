import { INotification, Notification } from "../../models/notificationModel";
import { NotificationType } from "../../utils/enum";



async function sendNotification(data: INotification) {
    switch (Number(data?.notificationType)) {
        case NotificationType.SOS_NOTIFICATION:
            await Notification.create({
                userId: data.userId,
                senderId: data?.senderId,
                message: data?.message,
                notificationType: NotificationType.SOS_NOTIFICATION,
                address: data?.address,
                location: data?.location
            })
            break;

        default:
            break;
    }
}

export default {
    sendNotification,
};
