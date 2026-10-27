import { Task } from "../models/taskModel";
import { ScheduledTask } from "../models/scheduledTaskModel";
import {
  TaskActiveStatus,
  TaskSkipReason,
  TaskStatus,
  TaskType,
  UserType,
} from "../utils/enum";
import mongoose from "mongoose";
import cron from "node-cron";
import moment from "moment-timezone";
import { Scheduling } from "../models/schedulingModel";
import { User } from "../models/userModel";
import { Company } from "../models/companyModel";
import { getCompanyAttendanceTimezone } from "../utils/helper/userHelper";
import { acquireLock, releaseLock } from "../utils/redisLock";
import {
  backfillSkippedScheduledTasksForCompany,
  getGuardTaskDayFlags,
} from "../utils/helper/taskSkipReasonHelper";
import {
  guardHasCheckedInOnDay,
  sendGuardTaskScheduledNotification,
} from "../utils/helper/guardScheduledTaskNotificationHelper";

// Re-export for callers that still import day-flag helpers from the scheduler.
export {
  getGuardTaskDayFlags,
  isGuardUnavailableForTaskOnDate,
  type GuardTaskDayFlags,
} from "../utils/helper/taskSkipReasonHelper";

const TASK_SCHEDULER_CRON_LOCK_KEY = "lock:task-scheduler:cron";
const TASK_SCHEDULER_CRON_LOCK_TTL_MS = 5 * 60 * 1000; // 5 minutes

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
  const isSiteTask = task.userType === UserType.SITE_SUPERVISOR;
  const assigneeId = isSiteTask ? task.siteSupervisorId : task.guardId;
  const createdAt = new Date();

  // Skip if an execution already exists for this task/day (any status).
  // Prevents duplicates when main task is edited after a day was completed.
  const alreadyExists = await scheduledTaskExists(task._id, task.type, startDate, endDate);
  if (alreadyExists) {
    console.log(
      `ScheduledTask already exists for task ${task._id} between ${startDate} and ${endDate}. Skipping create.`
    );
    return null;
  }

  // Get assignee's details and company ID, checking they are active and not deleted
  const guard = await User.findOne({ _id: assigneeId, isActive: 1, isDeleted: 0 }).select("companyId name");
  if (!guard) {
    console.log(`Assignee ${assigneeId} is inactive, deleted, or not found. Skipping ScheduledTask creation.`);
    return null;
  }

  let skipReason: TaskSkipReason | null = null;
  let halfDayLeave = false;
  let timezone = "UTC";
  if (guard.companyId) {
    timezone = await getCompanyAttendanceTimezone(guard.companyId);
  }
  // Guard tasks only: store leave/holiday/week-off as a company record with skipReason.
  if (!isSiteTask && guard.companyId) {
    const flags = await getGuardTaskDayFlags(
      assigneeId,
      new mongoose.Types.ObjectId(String(guard.companyId)),
      startDate,
      timezone
    );
    skipReason = flags.skipReason;
    halfDayLeave = flags.halfDayLeave;
    if (skipReason) {
      const localDate = moment.tz(moment(startDate).valueOf(), timezone).format("YYYY-MM-DD");
      console.log(
        `Guard ${assigneeId} has skipReason=${skipReason} on ${localDate}. Creating ScheduledTask for task ${task._id} without notifying the guard.`
      );
    }
  }

  const newScheduledTask = new ScheduledTask({
    guardId: isSiteTask ? null : task.guardId,
    siteSupervisorId: isSiteTask ? task.siteSupervisorId : null,
    siteManagementId: task.siteManagementId,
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
    skipReason: skipReason ?? null,
    halfDayLeave: !!halfDayLeave,
    attempts: [{
      attemptNumber: 1,
      status: TaskStatus.PENDING,
      statusHistory: [{
        status: TaskStatus.PENDING,
        documents: [],
        changedAt: createdAt,
      }],
    }],
    isDeleted: 0,
  });

  const savedTask = await newScheduledTask.save();

  const senderId = task.createdBy ? task.createdBy.toString() : guard?.companyId?.toString();

  // Skipped days are company records only — do not notify.
  // Guard and site tasks wait for the first check-in of that day. If the assignee
  // already checked in (task assigned later the same day), notify immediately.
  if (!skipReason) {
    const todayStart = moment.tz(timezone).startOf("day").toDate();
    const todayEnd = moment.tz(timezone).endOf("day").toDate();
    const coversToday = startDate <= todayEnd && endDate >= todayStart;
    const alreadyCheckedIn =
      coversToday && (await guardHasCheckedInOnDay(assigneeId, todayStart, todayEnd));
    if (alreadyCheckedIn) {
      await sendGuardTaskScheduledNotification({
        scheduledTaskId: savedTask._id.toString(),
        guardId: assigneeId.toString(),
        senderId,
      });
    }
  }

  /*
  // send notification to supervisor
  const supervisors = await findSupervisorsByCompany(guard?.companyId?.toString());

  if (supervisors.length > 0) {
    for (const supervisor of supervisors) {
      const isUserPermission = await isPermission(supervisor?._id.toString(), UserType.COMPANY_ROLE, {
        [UserType.COMPANY_ROLE]: ["task_main_list"],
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
  */

  // Check for active schedules and notify site (only for guard tasks)
  // If the task is assigned directly to a site, no guard schedule validation/notification is required.
  //comented for if again notification flow change we will use this
  /*if (task.userType !== UserType.SITE_SUPERVISOR) {
    const activeSchedules = await Scheduling.find({
      assigneeId: task.guardId,
      isDeleted: 0,
      isCancel: 1,
      fromDate: { $lte: startDate },
      toDate: { $gte: startDate },
    }).lean();

    if (activeSchedules.length > 0) {
      for (const schedule of activeSchedules) {
        // Prevent sending notification to the site if the site is the one who created the task
        if (schedule?.siteManagementId?.toString() !== senderId) {
          await sendNotification({
            senderId,
            recipientId: schedule?.siteManagementId?.toString(),
            notificationType: NotificationType.TASK_SCHEDULED,
            taskMongoId: savedTask?._id?.toString(),
          });
        }
      }
    }
  }*/

  return savedTask;
}

// Function to process all types of tasks (daily, one-time, weekly) for a specific company timezone in a single pass
async function processCompanyTasks(companyUserId: mongoose.Types.ObjectId, timezone: string) {
  try {
    const today = moment.tz(timezone).startOf("day").toDate();
    const endOfDay = moment.tz(timezone).clone().endOf("day").toDate();
    const currentDayOfWeek = moment.tz(timezone).day(); // 0 = Sunday, 6 = Saturday

    console.log(`Processing tasks for companyUserId ${companyUserId} in timezone ${timezone}: ${today} to ${endOfDay}`);

    // Fetch active and non-deleted company assignees (guards & sites) once
    const assigneeIds = await User.distinct("_id", {
      companyId: companyUserId,
      userType: { $in: [UserType.GUARD, UserType.SITE_SUPERVISOR] },
      isActive: 1,
      isDeleted: 0,
    });

    if (!assigneeIds.length) {
      console.log(`No guards or sites found for companyUserId ${companyUserId}`);
      return;
    }

    // Query all active and non-deleted tasks of all types (daily, one-time, weekly) for these assignees in a single pass
    const activeTasks = await Task.find({
      type: { $in: [TaskType.DAILY, TaskType.ONE_TIME, TaskType.WEEKLY] },
      $or: [
        { guardId: { $in: assigneeIds } },
        { siteSupervisorId: { $in: assigneeIds } },
      ],
      startDate: { $lte: endOfDay },
      endDate: { $gte: today },
      status: TaskActiveStatus.ACTIVE,
      isDeleted: 0,
    }).sort({ startDate: 1 });

    console.log(`Found ${activeTasks.length} active tasks for companyUserId ${companyUserId}`);

    for (const task of activeTasks) {
      // For weekly tasks, verify if today is one of the designated execution days
      if (task.type === TaskType.WEEKLY) {
        if (!task.daysOfWeek || !task.daysOfWeek.includes(currentDayOfWeek)) {
          continue;
        }
      }

      // Employee + Site Supervisor tasks require a valid, active schedule covering today.
      if (!task.scheduleId) {
        console.log(`Task ${task._id} does not have a scheduleId, skipping.`);
        continue;
      }
      const schedule = await Scheduling.findOne({
        _id: task.scheduleId,
        isDeleted: 0,
        isCancel: 1,
        fromDate: { $lte: today },
        toDate: { $gte: today },
      });
      if (!schedule) {
        console.log(`Schedule ${task.scheduleId} for task ${task._id} is inactive, cancelled, or deleted. Skipping ScheduledTask generation.`);
        continue;
      }

      // Determine date range for scheduled task execution
      // For ONE_TIME tasks, the execution date is today (the date the cron runs),
      // not the task's original startDate/endDate. The task query already ensures
      // today falls within [task.startDate, task.endDate], so we use today as the
      // actual execution window so the ScheduledTask reflects the real run date.
      const executionStart = today;
      const executionEnd = endOfDay;

      const exists = await scheduledTaskExists(task._id, task.type, executionStart, executionEnd);

      if (!exists) {
        await createScheduledTask(task, executionStart, executionEnd);
        console.log(`Created execution for ${task.type} task ${task._id} starting ${executionStart} in ${timezone}`);
      }
    }
  } catch (error) {
    console.error(`Error processing tasks for companyUserId ${companyUserId}:`, error);
    throw error; // Re-throw error so the caller knows it failed
  }
}

// Function to check if it's midnight in a specific timezone and process tasks
async function processTasks() {
  const lock = await acquireLock(TASK_SCHEDULER_CRON_LOCK_KEY, TASK_SCHEDULER_CRON_LOCK_TTL_MS);
  if (!lock) {
    console.log("Task scheduler cron skipped: lock not acquired");
    return;
  }

  try {
    console.log("Checking all companies for task scheduling in their respective timezones");

    // Fetch active company users to ensure we don't process suspended or deleted companies
    const activeCompanyUserIds = await User.distinct("_id", {
      userType: UserType.COMPANY,
      isActive: 1,
      isDeleted: 0,
    });

    // Get all active companies with timezone and lastTaskScheduleDate
    const companies = await Company.find({
      isDeleted: 0,
      company: { $in: activeCompanyUserIds }
    }).select("_id attendanceTimezone company lastTaskScheduleDate taskSkipBackfillDone").lean();

    if (!companies.length) {
      console.log("No active companies found");
      return;
    }

    for (const company of companies) {
      const timezone = company.attendanceTimezone || "UTC";

      // Get current time in company's timezone
      const companyTime = moment.tz(timezone);
      const todayLocalDate = companyTime.format("YYYY-MM-DD");

      if (!company.taskSkipBackfillDone) {
        try {
          const created = await backfillSkippedScheduledTasksForCompany(
            company.company as unknown as mongoose.Types.ObjectId,
            timezone
          );
          await Company.updateOne({ _id: company._id }, { $set: { taskSkipBackfillDone: true } });
          console.log(
            `Task skip backfill for companyUserId ${company.company}: created ${created} skipped rows`
          );
        } catch (error) {
          console.error(`Task skip backfill failed for company ${company.company}:`, error);
        }
      }

      // Check if tasks have already been processed for today in this company's timezone
      if (company.lastTaskScheduleDate !== todayLocalDate) {
        console.log(`Processing daily, one-time, and weekly tasks for companyUserId ${company.company} for date ${todayLocalDate} in timezone ${timezone}`);

        try {
          await processCompanyTasks(company.company as unknown as mongoose.Types.ObjectId, timezone);

          // Mark this company as processed for today so the cron does not repeat the same work
          await Company.updateOne(
            { _id: company._id },
            { $set: { lastTaskScheduleDate: todayLocalDate } }
          );
        } catch (error) {
          console.error(`Failed to process tasks for company ${company.company}. Date not updated.`);
        }
      }
    }
  } catch (error) {
    console.error("Error in processTasks:", error);
  } finally {
    await releaseLock(lock);
  }
}

// Initialize cron jobs
export const initializeTaskSchedulerCron = () => {
  cron.schedule(
    "*/30 * * * *",
    async () => {
      try {
        await processTasks();
      } catch (err) {
        console.error("Unhandled error in task scheduler cron:", err);
      }
    },
    {
      scheduled: true,
    }
  );
  console.log("Task scheduler cron job initialized to run every 30 minutes and check all companies' timezones");
};
