import cron from "node-cron";
import moment from "moment-timezone";
import { ScheduledTask } from "../models/scheduledTaskModel";
import { Scheduling } from "../models/schedulingModel";
import { NotificationType, TaskType, TaskStatus, UserType } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { getCompanyAttendanceTimezone, getShiftStartTimeForDay } from "../utils/helper/userHelper";

// Helper function to check if the current time is at least 5 minutes after the guard's shift start time
const checkShiftReminderEligibility = async (task: any, now: Date): Promise<boolean> => {
  try {
    if (task.userType === UserType.SITES) {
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

    // task.startDate represents the start of the execution day (e.g. 00:00:00 local time)
    const taskDayStart = moment.tz(task.startDate, timezone);

    // Construct the shift start datetime on the task's scheduled day in the company timezone
    const shiftStart = getShiftStartTimeForDay(shift.startTime, taskDayStart, timezone);
    if (!shiftStart) {
      return true; // If invalid, default to allowing reminder
    }

    // Get current time in company timezone
    const currentLocalTime = moment.tz(now, timezone);

    // If current time is before the shift start, do not send reminder yet
    if (currentLocalTime.isBefore(shiftStart)) {
      console.log(`[TaskReminder] Skipping task ${task._id} reminder. Shift starts at ${shift.startTime}, current local time is ${currentLocalTime.format()}`);
      return false;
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
    const oneHourAgo = moment().subtract(1, "hours").toDate();
    const sixHoursAgo = moment().subtract(6, "hours").toDate();
    const oneDayAgo = moment().subtract(24, "hours").toDate();

    // 1a. Process Daily Guard Tasks: remind hourly if not performed
    const dailyGuardTasks = await ScheduledTask.find({
      userType: UserType.GUARD,
      type: TaskType.DAILY,
      status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] },
      isDeleted: 0,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $or: [
        { lastRemindedAt: null },
        { lastRemindedAt: { $lte: oneHourAgo } }
      ]
    });

    // 1b. Process Site Tasks (Daily & Weekly): remind every 6 hours if not performed
    const siteTasks = await ScheduledTask.find({
      userType: UserType.SITES,
      type: { $in: [TaskType.DAILY, TaskType.WEEKLY] },
      status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] },
      isDeleted: 0,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $or: [
        { lastRemindedAt: null },
        { lastRemindedAt: { $lte: sixHoursAgo } }
      ]
    });

    // 2. Process Weekly Guard Tasks: remind daily if not performed (notify once a day)
    const weeklyGuardTasks = await ScheduledTask.find({
      userType: UserType.GUARD,
      type: TaskType.WEEKLY,
      status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS] },
      isDeleted: 0,
      startDate: { $lte: now },
      endDate: { $gte: now },
      $or: [
        { lastRemindedAt: null },
        { lastRemindedAt: { $lte: oneDayAgo } }
      ]
    });

    const processTasks = async (tasks: any[], label: string) => {
      console.log(`[TaskReminder] Found ${tasks.length} active ${label} tasks requiring reminder check.`);
      for (const task of tasks) {
        const recipientId = task.userType === UserType.SITES ? task.siteId : task.guardId;
        if (!recipientId) continue;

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
          console.error(`Failed to send ${label} reminder for task ${task._id}:`, err);
          // Rollback on failure
          await ScheduledTask.updateOne(
            { _id: task._id },
            { $set: { lastRemindedAt: currentLastRemindedAt } }
          );
        }
      }
    };

    await processTasks(dailyGuardTasks, "daily guard");
    await processTasks(siteTasks, "site");
    await processTasks(weeklyGuardTasks, "weekly guard");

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
  console.log("✅ Task reminder cron initialized (runs every 10 minutes)");
};
