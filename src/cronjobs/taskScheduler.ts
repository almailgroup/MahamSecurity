import { Task } from "../models/taskModel";
import { ScheduledTask } from "../models/scheduledTaskModel";
import { NotificationType, TaskType, UserType } from "../utils/enum";
import mongoose from "mongoose";
import cron from "node-cron";
import moment from "moment";
import { Scheduling } from "../models/schedulingModel";
import { TaskStatus } from "../utils/enum";
import { User } from "../models/userModel";
import { sendNotification } from "../controllers/notification/notificationController";
import { findSupervisorsByCompany } from "../utils/helper/userHelper";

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
async function createScheduledTask(task: any, startDate: Date, endDate: Date) {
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
    const guard = await User.findById(task.guardId).select('companyId name');
    if (!guard) return savedTask;

    const company = await User.findById({_id: guard?.companyId}).select('name')

    // Send notification to guard
    await sendNotification({
        notificationType: NotificationType.TASK_SCHEDULED,
        recipientId: task?.guardId?.toString(),
        senderId: guard?.companyId?.toString(),
        taskMongoId: savedTask?._id?.toString(),
        userType: UserType.GUARD,
        senderType: UserType.COMPANY,
        taskStatus: TaskStatus.PENDING,
        taskTitle: task?.title,
        guardName: guard?.name,
        companyName: company?.name,
        task: savedTask
    });

    // send notification to supervisor
    const supervisors = await findSupervisorsByCompany(guard?.companyId?.toString())
    
    if (supervisors.length > 0) {
        for (const supervisor of supervisors) {
            await sendNotification({
                notificationType: NotificationType.TASK_SCHEDULED,
                recipientId: supervisor?._id.toString(),
                senderId: guard?.companyId?.toString(),
                taskMongoId: savedTask?._id?.toString(),
                userType: UserType.SUPERVISOR,
                senderType: UserType.COMPANY,
                taskStatus: TaskStatus.PENDING,
                taskTitle: task?.title,
                guardName: guard?.name,
                companyName: company?.name,
                task: savedTask
            });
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
                notificationType: NotificationType.TASK_SCHEDULED,
                recipientId: schedule?.siteId?.toString(),
                senderId: guard?.companyId?.toString(),
                taskMongoId: savedTask?._id?.toString(),
                userType: UserType.SITES,
                senderType: UserType.COMPANY,
                taskStatus: TaskStatus.PENDING,
                taskTitle: task?.title,
                guardName: guard?.name,
                companyName: company?.name,
                task: savedTask
            });
        }
    }

    return savedTask;
}

// Function to process daily tasks
async function processDailyTasks() {
    try {
        // Get tomorrow's date range
        const today = moment("2025-06-21").startOf("day").utc().toDate();
        const endOfDay = moment(today).endOf("day").utc().toDate();
        console.log("Generating attendance for UTC date:", today, endOfDay);

        const activeTasks = await Task.find({
            type: TaskType.DAILY,
            startDate: { $lte: endOfDay },
            endDate: { $gte: today },
            isDeleted: 0,
        }).sort({ startDate: 1 });
        console.log("Active tasks:", activeTasks);
        for (const task of activeTasks) {
            const exists = await scheduledTaskExists(
                task._id,
                task.type,
                today,
                endOfDay
            );

            if (!exists) {
                await createScheduledTask(task, today, endOfDay);
                console.log(`Created daily task for ${today}`);
            }
        }
    } catch (error) {
        console.error("Error processing daily tasks:", error);
    }
}

// Function to process weekly tasks
async function processWeeklyTasks() {
    try {
        // Get the start and end of next week
        // Start from next Sunday (day 0) and end on next Saturday (day 6)
        const nextWeekStart = moment().add(1, "week").startOf("week").utc();
        // task's end time (18:29:59)
        const nextWeekEnd = moment(nextWeekStart)
            .add(7, "days")
            .set({
                hour: 18,
                minute: 29,
                second: 59,
            })
            .utc();

        const activeTasks = await Task.find({
            type: TaskType.WEEKLY,
            startDate: { $lte: nextWeekEnd.toDate() },
            endDate: { $gte: nextWeekStart.toDate() },
            isDeleted: 0,
        }).sort({ startDate: 1 });

        for (const task of activeTasks) {
            // Calculate the intersection of task dates with next week
            const taskStart = moment(task.startDate).utc();
            const taskEnd = moment(task.endDate).utc();

            // Get the effective start and end dates for next week
            const effectiveStart = taskStart.isBefore(nextWeekStart)
                ? nextWeekStart
                : taskStart;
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
                    await createScheduledTask(
                        task,
                        effectiveStart.toDate(),
                        effectiveEnd.toDate()
                    );
                    console.log(
                        `Created new weekly scheduled task for guard ${task.guardId} for next week`
                    );
                } else {
                    console.log(
                        `Weekly scheduled task already exists for task ${task._id} for next week`
                    );
                }
            }
        }
    } catch (error) {
        console.error("Error in weekly task scheduler:", error);
    }
}

// Initialize cron jobs
export const initializeTaskSchedulerCron = () => {
    // Daily cron job - runs at midnight UTC every day
    cron.schedule(
        // "0 0 * * *",
        "*/10 * * * * *",
        () => {
            processDailyTasks();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );
    console.log(
        "Daily task scheduler cron job initialized to run at UTC midnight"
    );

    // Weekly cron job - runs at midnight UTC every Saturday
    cron.schedule(
        "0 0 * * 6",
        () => {
            processWeeklyTasks();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );
    console.log(
        "Weekly task scheduler cron job initialized to run at UTC midnight on Saturdays"
    );
};
