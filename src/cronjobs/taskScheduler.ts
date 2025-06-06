import { Task } from "../models/taskModel";
import { ScheduledTask } from "../models/scheduledTaskModel";
import { TaskType } from "../utils/enum";
import mongoose from "mongoose";
import cron from "node-cron";
import moment from "moment";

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
        isCompleted: false,
        isDeleted: 0,
    });
    return await newScheduledTask.save();
}

// Function to process daily tasks
async function processDailyTasks() {
    try {
        // Get tomorrow's date range
        const today = moment().startOf("day").utc().toDate();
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
        "0 0 * * *",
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
        "*/10 * * * * *",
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
