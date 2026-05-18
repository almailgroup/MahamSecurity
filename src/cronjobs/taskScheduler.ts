import { Task } from "../models/taskModel";
import { ScheduledTask } from "../models/scheduledTaskModel";
import { NotificationType, TaskType, UserType } from "../utils/enum";
import mongoose from "mongoose";
import cron from "node-cron";
import moment from "moment-timezone";
import { Scheduling } from "../models/schedulingModel";
import { TaskStatus } from "../utils/enum";
import { User } from "../models/userModel";
import { Company } from "../models/companyModel";
import { sendNotification } from "../controllers/notification/notificationController";
import { findSupervisorsByCompany } from "../utils/helper/userHelper";
import { isPermission } from "../middlewares/userPermission";

// Function to check if a scheduled task already exists for the period
async function scheduledTaskExists(
  taskId: mongoose.Types.ObjectId,
  type: TaskType,
  startDate: Date,
  endDate: Date
) {
  const existingTask = await ScheduledTask.findOne({
    taskId,
    type,
    startDate: { $gte: startDate },
    endDate: { $lte: endDate },
    isDeleted: 0,
  });
  return !!existingTask;
}

// Function to create a new scheduled task
export async function createScheduledTask(task: any, startDate: Date, endDate: Date) {
  const newScheduledTask = new ScheduledTask({
    guardId: task.guardId,
    taskId: task._id,
    title: task.title,
    description: task.description,
    startDate,
    endDate,
    type: task.type,
    status: TaskStatus.PENDING,
    isDeleted: 0,
  });

  const savedTask = await newScheduledTask.save();

  // Get guard's details and company ID
  const guard = await User.findById(task.guardId).select("companyId name");
  if (!guard) return savedTask;

  // Send notification to guard
  await sendNotification({
    senderId: guard?.companyId?.toString(),
    recipientId: task?.guardId?.toString(),
    notificationType: NotificationType.TASK_SCHEDULED,
    taskMongoId: savedTask?._id?.toString(),
  });

  // send notification to supervisor
  const supervisors = await findSupervisorsByCompany(guard?.companyId?.toString());

  if (supervisors.length > 0) {
    for (const supervisor of supervisors) {
      const isUserPermission = await isPermission(supervisor?._id.toString(), UserType.SUPERVISOR, {
        [UserType.SUPERVISOR]: ["task_main_list"],
      });

      if (isUserPermission) {
        await sendNotification({
          senderId: guard?.companyId?.toString(),
          recipientId: supervisor?._id.toString(),
          notificationType: NotificationType.TASK_SCHEDULED,
          taskMongoId: savedTask?._id?.toString(),
        });
      }
    }
  }

  // Check for active schedules and notify site
  const activeSchedules = await Scheduling.find({
    guardId: task.guardId,
    isDeleted: 0,
    isCancel: 1,
    $or: [
      {
        fromDate: { $lte: startDate },
        toDate: { $gte: startDate },
      },
    ],
  }).lean();

  if (activeSchedules.length > 0) {
    for (const schedule of activeSchedules) {
      await sendNotification({
        senderId: guard?.companyId?.toString(),
        recipientId: schedule?.siteId?.toString(),
        notificationType: NotificationType.TASK_SCHEDULED,
        taskMongoId: savedTask?._id?.toString(),
      });
    }
  }

  return savedTask;
}

// Function to process daily tasks for a specific company timezone
async function processDailyTasks(companyId: mongoose.Types.ObjectId, timezone: string, company: any) {
  try {
    // Get today's date range in company's timezone
    const today = moment.tz(timezone).startOf("day").toDate();
    const endOfDay = moment.tz(timezone).clone().endOf("day").toDate();

    console.log(`Processing daily tasks for company ${companyId} in timezone ${timezone}: ${today} to ${endOfDay}`);

    const companyGuards = await User.find({
      companyId: company,
      userType: UserType.GUARD,
      isDeleted: 0,
    })
      .select("_id")
      .lean();

    const guardIds = companyGuards.map((guard) => guard._id);

    if (!guardIds.length) {
      console.log(`No guards found for company ${companyId}`);
      return;
    }
    const activeTasks = await Task.find({
      type: TaskType.DAILY,
      guardId: { $in: guardIds },
      startDate: { $lte: endOfDay },
      endDate: { $gte: today },
      isDeleted: 0,
    }).sort({ startDate: 1 });

    console.log(`Found ${activeTasks.length} active daily tasks for company ${companyId}`);

    for (const task of activeTasks) {
      const exists = await scheduledTaskExists(task._id, task.type, today, endOfDay);

      if (!exists) {
        await createScheduledTask(task, today, endOfDay);
        console.log(`Created daily task for ${today} in ${timezone}`);
      }
    }
  } catch (error) {
    console.error(`Error processing daily tasks for company ${companyId}:`, error);
  }
}

// Function to process weekly tasks for a specific company timezone
async function processWeeklyTasks(companyId: mongoose.Types.ObjectId, timezone: string) {
  try {
    // Get the start and end of next week in company's timezone
    const nextWeekStart = moment.tz(timezone).add(1, "week").startOf("week");
    const nextWeekEnd = moment.tz(timezone)
      .clone()
      .add(1, "week")
      .endOf("week")
      .set({
        hour: 18,
        minute: 29,
        second: 59,
      });

    console.log(`Processing weekly tasks for company ${companyId} in timezone ${timezone}: ${nextWeekStart.format()} to ${nextWeekEnd.format()}`);

    const activeTasks = await Task.find({
      type: TaskType.WEEKLY,
      company: companyId,
      startDate: { $lte: nextWeekEnd.toDate() },
      endDate: { $gte: nextWeekStart.toDate() },
      isDeleted: 0,
    }).sort({ startDate: 1 });

    console.log(`Found ${activeTasks.length} active weekly tasks for company ${companyId}`);

    for (const task of activeTasks) {
      // Calculate the intersection of task dates with next week
      const taskStart = moment.tz(task.startDate, timezone);
      const taskEnd = moment.tz(task.endDate, timezone);

      // Get the effective start and end dates for next week
      const effectiveStart = taskStart.isBefore(nextWeekStart) ? nextWeekStart : taskStart;
      const effectiveEnd = taskEnd.isAfter(nextWeekEnd) ? nextWeekEnd : taskEnd;

      console.log("Task dates:", {
        taskStart: taskStart.format(),
        taskEnd: taskEnd.format(),
        nextWeekStart: nextWeekStart.format(),
        nextWeekEnd: nextWeekEnd.format(),
        effectiveStart: effectiveStart.format(),
        effectiveEnd: effectiveEnd.format(),
      });

      // Check if there's any overlap with next week
      if (effectiveStart.isBefore(effectiveEnd)) {
        const exists = await scheduledTaskExists(
          task._id,
          task.type,
          effectiveStart.toDate(),
          effectiveEnd.toDate()
        );

        if (!exists) {
          await createScheduledTask(task, effectiveStart.toDate(), effectiveEnd.toDate());
          console.log(`Created new weekly scheduled task for guard ${task.guardId} for next week in ${timezone}`);
        } else {
          console.log(`Weekly scheduled task already exists for task ${task._id} for next week`);
        }
      }
    }
  } catch (error) {
    console.error(`Error in weekly task scheduler for company ${companyId}:`, error);
  }
}

// Function to check if it's midnight in a specific timezone and process tasks
async function processTasks() {
  try {
    console.log("Checking all companies for midnight in their respective timezones");

    // Get all active companies with timezone
    const companies = await Company.find({ isDeleted: 0 }).select("_id attendanceTimezone company").lean();

    if (!companies.length) {
      console.log("No active companies found");
      return;
    }

    for (const company of companies) {
      const timezone = company.attendanceTimezone || "UTC";

      // Get current time in company's timezone
      const companyTime = moment.tz(timezone);
      const hour = companyTime.hours();
      const minute = companyTime.minutes();

      // Check if it's exactly midnight in the company's timezone
      if (hour === 0 && minute === 0) {
        console.log(`It's midnight in ${timezone} for company ${company._id}`);
        await processDailyTasks(company._id, timezone,company.company);
      }

      // Check if it's exactly Saturday midnight in the company's timezone
      const dayOfWeek = companyTime.day(); // 0 = Sunday, 6 = Saturday
      if (dayOfWeek === 6 && hour === 0 && minute === 0) {
        console.log(`It's Saturday midnight in ${timezone} for company ${company._id}`);

        // Process weekly tasks
        await processWeeklyTasks(company._id, timezone);
      }
    }
  } catch (error) {
    console.error("Error in processTasks:", error);
  }
}

// Initialize cron jobs
export const initializeTaskSchedulerCron = () => {
  // Hourly cron job - runs every hour at minute 0 to check all companies' midnight in their respective timezones
  cron.schedule(
    "*/30 * * * *",
    () => {
      processTasks();
    },
    {
      scheduled: true,
    }
  );
  console.log("Task scheduler cron job initialized to run every hour and check all companies' timezones");
};
