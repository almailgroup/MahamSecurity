import cron from "node-cron";
import moment from "moment-timezone";
import { ScheduledTask } from "../models/scheduledTaskModel";
import { Scheduling } from "../models/schedulingModel";
import { CompnaySetting } from "../models/SettingModel";
import { NotificationType, TaskType, TaskStatus, UserType } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { getCompanyAttendanceTimezone, getShiftStartTimeForDay, getShiftEndTimeForDay } from "../utils/helper/userHelper";

// Helper function to check if the current time is at least 5 minutes after the guard's shift start time
const checkShiftReminderEligibility = async (task: any, now: Date): Promise<boolean> => {
  try {
    if (task.userType === UserType.SITE_SUPERVISOR) {
      return true; // Eligibility shift checks are strictly for guards
    }

    if (!task.scheduleId) {
      return true; // No guard schedule bound (e.g. site tasks), default to allowing reminder
    }

    const schedule = await Scheduling.findOne({ _id: task.scheduleId, isDeleted: 0 })
      .populate("shiftId")
      .lean();

    if (!schedule || !schedule.shiftId) {
      return true; // No schedule or shift details found, default to allowing reminder
    }

    const shift = schedule.shiftId as any;
    if (!shift.startTime) {
      return true; // No shift start time set, default to allowing reminder
    }

    // Get company timezone
    const timezone = await getCompanyAttendanceTimezone(String(schedule.companyId)) || "UTC";

    // Rescheduled tasks can belong to a past execution day. Their reminder must be
    // checked against today's shift; other task statuses retain their original-day check.
    const isRetryAttempt = task.status === TaskStatus.RESCHEDULED || (task.attempts?.length || 0) > 1;
    const taskDayStart = isRetryAttempt
      ? moment.tz(now, timezone).startOf("day")
      : moment.tz(task.startDate, timezone);

    // Construct the shift start datetime on the applicable execution day in the company timezone
    const shiftStart = getShiftStartTimeForDay(shift.startTime, taskDayStart, timezone);
    if (!shiftStart) {
      return true; // If invalid, default to allowing reminder
    }

    // Get current time in company timezone
    const currentLocalTime = moment.tz(now, timezone);

    // If current time is before the shift start or after the shift end, do not send reminder
    if (shift.endTime) {
      const shiftEnd = getShiftEndTimeForDay(shift.startTime, shift.endTime, taskDayStart, timezone);
      if (currentLocalTime.isBefore(shiftStart) || (shiftEnd && currentLocalTime.isAfter(shiftEnd))) {
        console.log(`[TaskReminder] Skipping task ${task._id} reminder. Shift is ${shift.startTime} to ${shift.endTime}, current local time is ${currentLocalTime.format()}`);
        return false;
      }
    } else {
      if (currentLocalTime.isBefore(shiftStart)) {
        console.log(`[TaskReminder] Skipping task ${task._id} reminder. Shift starts at ${shift.startTime}, current local time is ${currentLocalTime.format()}`);
        return false;
      }
    }

    return true;
  } catch (error) {
    console.error(`Error checking shift reminder eligibility for task ${task._id}:`, error);
    return true; // Default to true on error so we don't silence reminders completely
  }
};

const processTaskReminders = async () => {
  try {
    const now = new Date();

    // Fetch all active company settings
    const companySettingsCache = new Map<string, any>();
    const allSettings = await CompnaySetting.find({ isDeleted: 0 }).lean();
    allSettings.forEach((setting) => {
      companySettingsCache.set(String(setting.companyId), setting);
    });

    // Pending and in-progress tasks only receive reminders within their scheduled window.
    const skipReasonFilter = {
      $or: [{ skipReason: null }, { skipReason: { $exists: false } }],
    };

    const scheduledTasks = await ScheduledTask.find({
      type: { $in: [TaskType.DAILY, TaskType.WEEKLY, TaskType.ONE_TIME] },
      status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] },
      isDeleted: 0,
      startDate: { $lte: now },
      $and: [
        skipReasonFilter,
        {
          $or: [
            { endDate: { $gte: now } }, // Standard condition (sites and current day)
            {
              userType: UserType.GUARD,
              endDate: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) }, // 24-hour grace period for overnight shifts
            },
          ],
        },
      ],
    })
      .populate({ path: "guardId", select: "companyId" })
      .populate({ path: "siteSupervisorId", select: "companyId" });

    // A task can be rescheduled after its original end date. Do not apply the
    // original scheduling window in that case; reminders continue until its
    // status changes to completed, cancelled, or deleted.
    const rescheduledTasks = await ScheduledTask.find({
      type: { $in: [TaskType.DAILY, TaskType.WEEKLY, TaskType.ONE_TIME] },
      status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] },
      isDeleted: 0,
      $and: [
        skipReasonFilter,
        {
          $or: [{ "attempts.1": { $exists: true } }, { status: TaskStatus.RESCHEDULED }],
        },
      ],
    })
      .populate({ path: "guardId", select: "companyId" })
      .populate({ path: "siteSupervisorId", select: "companyId" });

    const activeTaskMap = new Map(
      [...scheduledTasks, ...rescheduledTasks].map((task) => [task._id.toString(), task])
    );
    const activeTasks = [...activeTaskMap.values()];
    console.log(
      `[TaskReminder] Found ${scheduledTasks.length} scheduled and ${rescheduledTasks.length} rescheduled tasks requiring reminder check.`
    );

    for (const task of activeTasks) {
      const isSite = task.userType === UserType.SITE_SUPERVISOR;
      const recipientId = isSite ? (task.siteSupervisorId as any)?._id : (task.guardId as any)?._id;
      const companyId = isSite ? (task.siteSupervisorId as any)?.companyId : (task.guardId as any)?.companyId;

      if (!recipientId || !companyId) continue;

      // Same gate as the assignee task list. The flag is set on that day's check-in.
      if (task.visibleToAssignee !== true) continue;

      const companySetting = companySettingsCache.get(String(companyId));
      let intervalMinutes: number | undefined;

      if (isSite) {
        if (task.type === TaskType.ONE_TIME) intervalMinutes = companySetting?.siteOneTimeTaskReminderMinutes;
        else if (task.type === TaskType.DAILY) intervalMinutes = companySetting?.siteDailyTaskReminderMinutes;
        else if (task.type === TaskType.WEEKLY) intervalMinutes = companySetting?.siteWeeklyTaskReminderMinutes;
      } else {
        if (task.type === TaskType.ONE_TIME) intervalMinutes = companySetting?.guardOneTimeTaskReminderMinutes;
        else if (task.type === TaskType.DAILY) intervalMinutes = companySetting?.guardDailyTaskReminderMinutes;
        else if (task.type === TaskType.WEEKLY) intervalMinutes = companySetting?.guardWeeklyTaskReminderMinutes;
      }

      if (intervalMinutes === undefined || intervalMinutes <= 0) continue;

      const referenceTime = task.lastRemindedAt || (task as any).createdAt;
      const intervalMs = intervalMinutes * 60 * 1000;
      const bufferMs = 2 * 60 * 1000; // 2-minute buffer to account for cron job execution delays

      // Check if enough time has passed since the last reminder (or creation time if first reminder)
      if (now.getTime() - new Date(referenceTime).getTime() >= (intervalMs - bufferMs)) {
        // Check shift timing eligibility before sending reminder
        const isEligible = await checkShiftReminderEligibility(task, now);
        if (!isEligible) {
          continue;
        }

        // Claim record for this run
        const currentLastRemindedAt = task.lastRemindedAt;
        const updateResult = await ScheduledTask.updateOne(
          { _id: task._id, lastRemindedAt: currentLastRemindedAt },
          { $set: { lastRemindedAt: now } }
        );

        if (updateResult.modifiedCount === 0) {
          continue; // claimed by another run
        }

        try {
          await sendNotification({
            recipientId: recipientId.toString(),
            notificationType: NotificationType.TASK_REMINDER,
            taskMongoId: task._id.toString(),
          });
        } catch (err) {
          console.error(`Failed to send reminder for task ${task._id}:`, err);
          // Rollback on failure
          await ScheduledTask.updateOne(
            { _id: task._id },
            { $set: { lastRemindedAt: currentLastRemindedAt } }
          );
        }
      }
    }

  } catch (error) {
    console.error("Error processing task reminders:", error);
  }
};

export const initializeTaskReminderCron = () => {
  // Check every 10 minutes
  cron.schedule(
    "*/30 * * * *",
    async () => {
      await processTaskReminders();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );
  console.log("✅ Task reminder cron initialized (runs every 30 minutes)");
};
