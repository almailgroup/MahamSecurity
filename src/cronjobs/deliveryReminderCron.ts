import cron from "node-cron";
import { Delivery } from "../models/deliveryModel";
import { DeliveryActivityAction, DeliveryStatus, NotificationType, UserType } from "../utils/enum";
import {
    DELIVERY_REMINDER_INTERVAL_MS,
    getGuardShiftState,
    notifyDeliveryUsers,
} from "../utils/helper/deliveryHelper";

let running = false;

const processDeliveryReminders = async () => {
    if (running) return;
    running = true;
    try {
        // First reminder is 30 min after accept (lastRemindedAt set on accept).
        // Do not treat null as due — that fired reminders immediately.
        const dueBefore = new Date(Date.now() - DELIVERY_REMINDER_INTERVAL_MS);
        const deliveries = await Delivery.find({
            status: DeliveryStatus.EXPECTED,
            isDeleted: 0,
            guardId: { $ne: null },
            lastRemindedAt: { $ne: null, $lte: dueBefore },
        }).select("_id siteManagementId companyId guardId lastRemindedAt");

        for (const delivery of deliveries) {
            const shiftState = await getGuardShiftState(
                String(delivery.guardId),
                String(delivery.siteManagementId),
                String(delivery.companyId)
            );
            if (shiftState !== "on" && shiftState !== "unknown") continue;

            const reminded = await Delivery.findOneAndUpdate(
                {
                    _id: delivery._id,
                    status: DeliveryStatus.EXPECTED,
                    isDeleted: 0,
                    lastRemindedAt: { $ne: null, $lte: dueBefore },
                },
                {
                    $set: { lastRemindedAt: new Date() },
                    $inc: { reminderCount: 1 },
                    $push: {
                        activities: {
                            action: DeliveryActivityAction.REMINDED,
                            actorId: delivery.siteManagementId,
                            actorType: UserType.SITE_MANAGEMENT,
                            comment: "",
                            documents: [],
                            createdAt: new Date(),
                        },
                    },
                },
                { new: true }
            );
            if (!reminded?.guardId) continue;

            await notifyDeliveryUsers([String(reminded.guardId)], {
                notificationType: NotificationType.DELIVERY_REMINDER,
                title: "Delivery reminder",
                message: "A delivery is still expected. Mark it received when the parcel arrives.",
                deliveryId: String(reminded._id),
                siteManagementId: String(reminded.siteManagementId),
                guardId: String(reminded.guardId),
            });
        }
    } catch (error) {
        console.error("[DeliveryReminder] failed", error);
    } finally {
        running = false;
    }
};

export const initializeDeliveryReminderCron = () => {
    cron.schedule("*/30 * * * *", () => {
        void processDeliveryReminders();
    });
};

