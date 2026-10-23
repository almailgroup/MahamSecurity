import moment from "moment-timezone";
import { leaveModelDoc } from "../../models/leaveModel";
import { CompnaySetting } from "../../models/SettingModel";
import { Scheduling } from "../../models/schedulingModel";
import { NotificationType } from "../enum";import { sendNotification } from "../../controllers/notification/notificationController";
import { sendNotificationToCompanyAndSupervisors } from "./notificationHelper";
import {
    isLeaveCompanyPending,
    isLeaveSitePending,
} from "../../services/leaveApprovalService";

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
    const sitePending = isLeaveSitePending(leave as leaveModelDoc);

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

    if (companyPending && sitePending) {
        const schedules = await Scheduling.find({
            assigneeId: guard._id,
            isDeleted: 0,
            isCancel: 1,
        }).select("siteManagementId fromDate toDate");

        const leaveDateStrings = (leave.leaveDate || []).map((ld) => ld.date);
        const notifiedSiteIds = new Set<string>();

        for (const schedule of schedules) {
            const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
            const scheduleTo = moment(schedule.toDate).endOf("day").utc();

            for (const leaveDateStr of leaveDateStrings) {
                const leaveDay = moment(leaveDateStr).startOf("day").utc();
                if (leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) {
                    const siteIdStr = String(schedule.siteManagementId);
                    if (!notifiedSiteIds.has(siteIdStr)) {
                        await sendNotification({
                            ...baseNotification,
                            senderId: guard._id,
                            recipientId: schedule.siteManagementId,
                        });
                        notifiedSiteIds.add(siteIdStr);
                    }
                }
            }
        }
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
