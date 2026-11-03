import { leaveModelDoc } from "../../models/leaveModel";
import { CompnaySetting } from "../../models/SettingModel";
import { NotificationType } from "../enum";
import { sendNotificationToCompanyAndSupervisors } from "./notificationHelper";
import { isLeaveCompanyPending } from "../../services/leaveApprovalService";

const DEFAULT_REMINDER_INTERVAL_MINUTES = 1440;

export const sendLeavePendingReminderNotifications = async ({
    leave,
    guard,
    companyUserId,
}: {
    leave: Pick<
        leaveModelDoc,
        "_id" | "leaveDate" | "siteStatus" | "companyStatus" | "status" | "isCancelled"
    >;
    guard: { _id: unknown; name?: string };
    companyUserId: string;
}) => {
    const baseNotification = {
        leaveId: leave._id,
        notificationType: NotificationType.LEAVE_PENDING_REMINDER,
    };

    const companyPending = isLeaveCompanyPending(leave as leaveModelDoc);

    if (companyPending) {
        await sendNotificationToCompanyAndSupervisors(
            companyUserId,
            {
                ...baseNotification,
                senderId: guard._id,
            },
            "leave"
        );
    }
};

export const getCompanyLeaveReminderIntervalMinutes = async (
    companyUserId: string
): Promise<number> => {
    const companySetting = await CompnaySetting.findOne({
        companyId: companyUserId,
        isDeleted: 0,
    })
        .select("leavePendingReminderIntervalMinutes")
        .lean();

    return companySetting?.leavePendingReminderIntervalMinutes ?? DEFAULT_REMINDER_INTERVAL_MINUTES;
};

export const isLeaveReminderDue = (
    leave: { createdAt?: Date; lastReminderSentAt?: Date | null },
    intervalMinutes: number,
    nowMs: number = Date.now()
): boolean => {
    const intervalMs = intervalMinutes * 60 * 1000;
    const anchorMs = leave.lastReminderSentAt
        ? new Date(leave.lastReminderSentAt).getTime()
        : new Date(leave.createdAt ?? 0).getTime();

    return anchorMs + intervalMs <= nowMs;
};
