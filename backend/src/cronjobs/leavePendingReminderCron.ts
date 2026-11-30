import cron from "node-cron";
import moment from "moment-timezone";
import { Leave } from "../models/leaveModel";
import { User } from "../models/userModel";
import { CompnaySetting } from "../models/SettingModel";
import { LeaveApprovalStatus } from "../utils/enum";
import { acquireLock, releaseLock } from "../utils/redisLock";
import {
    getCompanyLeaveReminderIntervalMinutes,
    isLeaveReminderDue,
    sendLeavePendingReminderNotifications,
} from "../utils/helper/leaveReminderHelper";

const LEAVE_REMINDER_CRON_LOCK_KEY = "lock:leave-pending-reminder:cron";
const LEAVE_REMINDER_CRON_LOCK_TTL_MS = 25 * 60 * 1000; // 25 minutes

export const processLeavePendingReminders = async () => {
    const lock = await acquireLock(LEAVE_REMINDER_CRON_LOCK_KEY, LEAVE_REMINDER_CRON_LOCK_TTL_MS);
    if (!lock) {
        console.log("Leave pending reminder cron skipped: lock not acquired");
        return;
    }

    try {
        const now = new Date();
        const pendingLeaves = await Leave.find({
            isDeleted: 0,
            isCancelled: { $ne: true },
            $or: [
                { companyStatus: LeaveApprovalStatus.PENDING },
                {
                    companyStatus: { $exists: false },
                    status: 1,
                },
            ],
        })
            .select(
                "_id userId leaveDate createdAt lastReminderSentAt reminderCount siteStatus companyStatus status isCancelled"
            )
            .lean();

        if (!pendingLeaves.length) {
            return;
        }

        const guardIds = [...new Set(pendingLeaves.map((leave) => String(leave.userId)))];
        const guards = await User.find({
            _id: { $in: guardIds },
            isDeleted: 0,
        })
            .select("_id name companyId")
            .lean();

        const guardById = new Map(guards.map((guard) => [String(guard._id), guard]));

        const companyUserIds = [
            ...new Set(guards.map((guard) => String(guard.companyId)).filter(Boolean)),
        ];
        const companySettings = await CompnaySetting.find({
            companyId: { $in: companyUserIds },
            isDeleted: 0,
        })
            .select("companyId leavePendingReminderIntervalMinutes")
            .lean();

        const intervalByCompanyUserId = new Map<string, number>(
            companySettings.map((setting) => [
                String(setting.companyId),
                setting.leavePendingReminderIntervalMinutes ?? 1440,
            ])
        );

        let sentCount = 0;

        for (const leave of pendingLeaves) {
            const guard = guardById.get(String(leave.userId));
            if (!guard?.companyId) continue;

            const companyUserId = String(guard.companyId);
            const intervalMinutes =
                intervalByCompanyUserId.get(companyUserId) ??
                (await getCompanyLeaveReminderIntervalMinutes(companyUserId));

            if (!isLeaveReminderDue(leave, intervalMinutes, now.getTime())) {
                continue;
            }

            await sendLeavePendingReminderNotifications({
                leave,
                guard,
                companyUserId,
            });

            await Leave.updateOne(
                { _id: leave._id },
                {
                    $set: { lastReminderSentAt: now },
                    $inc: { reminderCount: 1 },
                }
            );

            sentCount += 1;
        }

        if (sentCount > 0) {
            console.log(`Leave pending reminder cron sent ${sentCount} reminder(s)`);
        }
    } catch (error) {
        console.error("Error in leave pending reminder cron:", error);
    } finally {
        await releaseLock(lock);
    }
};

export const initializeLeavePendingReminderCron = () => {
    cron.schedule(
        "0,30 * * * *", // every 30 minutes UTC
        async () => {
            await processLeavePendingReminders();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("Leave pending reminder cron initialized (every 30 minutes UTC)");
};
