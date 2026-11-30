import mongoose from "mongoose";
import { Task } from "../../models/taskModel";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { TaskActiveStatus, TaskStatus, UserType } from "../enum";

export async function cancelAndDeactivateTasksForUser(
    userId: string | mongoose.Types.ObjectId,
    userType: UserType
) {
    const query = userType === UserType.GUARD 
        ? { guardId: userId } 
        : { siteSupervisorId: userId };

    // 1. Mark main Task documents as INACTIVE
    await Task.updateMany(
        query,
        { $set: { status: TaskActiveStatus.INACTIVE } }
    );

    // 2. Cancel all actionable ScheduledTask documents
    await ScheduledTask.updateMany(
        {
            ...query,
            status: { $in: [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED] }
        },
        { $set: { status: TaskStatus.CANCELED } }
    );
}
