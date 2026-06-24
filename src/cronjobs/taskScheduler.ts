import { Task } from "../models/taskModel";
import { ScheduledTask } from "../models/scheduledTaskModel";
import { NotificationType, TaskType, UserType, TaskActiveStatus } from "../utils/enum";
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
  const isSiteTask = task.userType === UserType.SITES;
  const assigneeId = isSiteTask ? task.siteId : task.guardId;

  const newScheduledTask = new ScheduledTask({
    guardId: isSiteTask ? null : task.guardId,
    siteId: isSiteTask ? task.siteId : null,
    scheduleId: task.scheduleId,
    taskId: task._id,
    title: task.title,
    description: task.description,
    startDate,
    endDate,
    type: task.type,
    // Store userType directly on the execution record (ScheduledTask) so we can query or filter by it directly without needing expensive database lookups/joins later.
    userType: task.userType || UserType.GUARD,
    status: TaskStatus.PENDING,
    isDeleted: 0,
  });

  const savedTask = await newScheduledTask.save();

  // Get assignee's details and company ID
  const guard = await User.findById(assigneeId).select("companyId name");
  if (!guard) return savedTask;

  const senderId = task.createdBy ? task.createdBy.toString() : guard?.companyId?.toString();

  // Send notification to guard / site
  await sendNotification({
    senderId,
    recipientId: assigneeId?.toString(),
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
          senderId,
          recipientId: supervisor?._id.toString(),
          notificationType: NotificationType.TASK_SCHEDULED,
          taskMongoId: savedTask?._id?.toString(),
        });
      }
    }
  }

  // Check for active schedules and notify site (only for guard tasks)
  // If the task is assigned directly to a site, no guard schedule validation/notification is required.
  if (task.userType !== UserType.SITES) {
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
        // Prevent sending notification to the site if the site is the one who created the task
        if (schedule?.siteId?.toString() !== senderId) {
          await sendNotification({
            senderId,
            recipientId: schedule?.siteId?.toString(),
            notificationType: NotificationType.TASK_SCHEDULED,
            taskMongoId: savedTask?._id?.toString(),
          });
        }
      }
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

    const companyAssignees = await User.find({
      companyId: company,
      userType: { $in: [UserType.GUARD, UserType.SITES] },
      isDeleted: 0,
    })
      .select("_id")
      .lean();

    const assigneeIds = companyAssignees.map((assignee) => assignee._id);

    if (!assigneeIds.length) {
      console.log(`No guards or sites found for company ${companyId}`);
      return;
    }
    const activeTasks = await Task.find({
      type: TaskType.DAILY,
      $or: [
        { guardId: { $in: assigneeIds } },
        { siteId: { $in: assigneeIds } },
      ],
      startDate: { $lte: endOfDay },
      endDate: { $gte: today },
      status: TaskActiveStatus.ACTIVE,
      isDeleted: 0,
    }).sort({ startDate: 1 });

    console.log(`Found ${activeTasks.length} active daily tasks for company ${companyId}`);

    for (const task of activeTasks) {
      // Guard tasks (UserType.GUARD) require a valid, active scheduling record to generate executions.
      // Site tasks (UserType.SITES) do not depend on schedules and generate tasks directly.
      if (task.userType !== UserType.SITES) {
        if (!task.scheduleId) {
          console.log(`Task ${task._id} does not have a scheduleId, skipping.`);
          continue;
        }
        const schedule = await Scheduling.findOne({
          _id: task.scheduleId,
          isDeleted: 0,
          isCancel: 1,
        });
        if (!schedule) {
          console.log(`Schedule ${task.scheduleId} for task ${task._id} is inactive, cancelled, or deleted. Skipping ScheduledTask generation.`);
          continue;
        }
      }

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

// Function to process one-time tasks for a specific company timezone
async function processOneTimeTasks(companyId: mongoose.Types.ObjectId, timezone: string, company: any) {
  try {
    const today = moment.tz(timezone).startOf("day").toDate();
    const endOfDay = moment.tz(timezone).clone().endOf("day").toDate();

    console.log(`Processing one-time tasks for company ${companyId} in timezone ${timezone}: ${today} to ${endOfDay}`);

    const companyAssignees = await User.find({
      companyId: company,
      userType: { $in: [UserType.GUARD, UserType.SITES] },
      isDeleted: 0,
    })
      .select("_id")
      .lean();

    const assigneeIds = companyAssignees.map((assignee) => assignee._id);

    if (!assigneeIds.length) {
      console.log(`No guards or sites found for company ${companyId}`);
      return;
    }

    const activeTasks = await Task.find({
      type: TaskType.ONE_TIME,
      $or: [
        { guardId: { $in: assigneeIds } },
        { siteId: { $in: assigneeIds } },
      ],
      startDate: { $lte: endOfDay },
      endDate: { $gte: today },
      status: TaskActiveStatus.ACTIVE,
      isDeleted: 0,
    }).sort({ startDate: 1 });

    console.log(`Found ${activeTasks.length} active one-time tasks for company ${companyId}`);

    for (const task of activeTasks) {
      if (task.userType !== UserType.SITES) {
        if (!task.scheduleId) {
          console.log(`Task ${task._id} does not have a scheduleId, skipping.`);
          continue;
        }
        const schedule = await Scheduling.findOne({
          _id: task.scheduleId,
          isDeleted: 0,
          isCancel: 1,
        });
        if (!schedule) {
          console.log(`Schedule ${task.scheduleId} for task ${task._id} is inactive, cancelled, or deleted. Skipping ScheduledTask generation.`);
          continue;
        }
      }

      const taskStart = task.startDate;
      const taskEnd = task.endDate;

      const exists = await scheduledTaskExists(task._id, task.type, taskStart, taskEnd);

      if (!exists) {
        await createScheduledTask(task, taskStart, taskEnd);
        console.log(`Created execution for one-time task ${task._id} starting ${taskStart} in ${timezone}`);
      }
    }
  } catch (error) {
    console.error(`Error processing one-time tasks for company ${companyId}:`, error);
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

    const companyAssignees = await User.find({
      companyId: companyId,
      userType: { $in: [UserType.GUARD, UserType.SITES] },
      isDeleted: 0,
    })
      .select("_id")
      .lean();

    const assigneeIds = companyAssignees.map((assignee) => assignee._id);

    if (!assigneeIds.length) {
      console.log(`No guards or sites found for company ${companyId}`);
      return;
    }

    const activeTasks = await Task.find({
      type: TaskType.WEEKLY,
      $or: [
        { guardId: { $in: assigneeIds } },
        { siteId: { $in: assigneeIds } },
      ],
      startDate: { $lte: nextWeekEnd.toDate() },
      endDate: { $gte: nextWeekStart.toDate() },
      status: TaskActiveStatus.ACTIVE,
      isDeleted: 0,
    }).sort({ startDate: 1 });

    console.log(`Found ${activeTasks.length} active weekly tasks for company ${companyId}`);

    for (const task of activeTasks) {
      // Guard tasks (UserType.GUARD) require a valid, active scheduling record to generate executions.
      // Site tasks (UserType.SITES) do not depend on schedules and generate tasks directly.
      if (task.userType !== UserType.SITES) {
        if (!task.scheduleId) {
          console.log(`Task ${task._id} does not have a scheduleId, skipping.`);
          continue;
        }
        const schedule = await Scheduling.findOne({
          _id: task.scheduleId,
          isDeleted: 0,
          isCancel: 1,
        });
        if (!schedule) {
          console.log(`Schedule ${task.scheduleId} for task ${task._id} is inactive, cancelled, or deleted. Skipping ScheduledTask generation.`);
          continue;
        }
      }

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
        if (task.daysOfWeek && task.daysOfWeek.length > 0) {
          // Loop through each day from effectiveStart to effectiveEnd
          const currentDay = effectiveStart.clone().startOf("day");
          const endDay = effectiveEnd.clone().startOf("day");

          while (currentDay.isSameOrBefore(endDay)) {
            const currentDayOfWeek = currentDay.day();
            if (task.daysOfWeek.includes(currentDayOfWeek)) {
              const dayStart = currentDay.clone().toDate();
              const dayEnd = currentDay.clone().endOf("day").toDate();

              const exists = await scheduledTaskExists(
                task._id,
                task.type,
                dayStart,
                dayEnd
              );

              if (!exists) {
                await createScheduledTask(task, dayStart, dayEnd);
                console.log(`Created new weekly scheduled task for guard/site ${task.guardId} for day ${currentDayOfWeek} in ${timezone}`);
              } else {
                console.log(`Weekly scheduled task already exists for task ${task._id} for day ${currentDayOfWeek}`);
              }
            }
            currentDay.add(1, "day");
          }
        } else {
          const exists = await scheduledTaskExists(
            task._id,
            task.type,
            effectiveStart.toDate(),
            effectiveEnd.toDate()
          );

          if (!exists) {
            await createScheduledTask(task, effectiveStart.toDate(), effectiveEnd.toDate());
            console.log(`Created new weekly scheduled task for guard/site ${task.guardId} for next week in ${timezone}`);
          } else {
            console.log(`Weekly scheduled task already exists for task ${task._id} for next week`);
          }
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
        await processDailyTasks(company._id, timezone, company.company);
        await processOneTimeTasks(company._id, timezone, company.company);
      }

      // Check if it's exactly Saturday midnight in the company's timezone
      const dayOfWeek = companyTime.day(); // 0 = Sunday, 6 = Saturday

      if (dayOfWeek === 6 && hour === 0 && minute === 0) {
        console.log(`It's Saturday midnight in ${timezone} for company ${company._id}`);

        // Process weekly tasks
        // Note: We pass company.company (the User ObjectId of the company) because Tasks and Guards
        // use this User _id as their "companyId", NOT the _id of the companies collection document.
        await processWeeklyTasks(company.company as any, timezone);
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
