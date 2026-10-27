import mongoose from "mongoose";
import { Attendance } from "../../models/attendanceModel";
import { Notification } from "../../models/notificationModel";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { sendNotification } from "../../controllers/notification/notificationController";
import { NotificationType, TaskStatus, UserType } from "../enum";

const openTaskStatuses = [TaskStatus.PENDING, TaskStatus.IN_PROGRESS, TaskStatus.RESCHEDULED];

/** True when this guard already has a check-in inside the company-local day. */
export async function guardHasCheckedInOnDay(
  guardId: mongoose.Types.ObjectId | string,
  dayStart: Date,
  dayEnd: Date,
  excludeAttendanceId?: mongoose.Types.ObjectId | string
): Promise<boolean> {
  const filter: Record<string, unknown> = {
    userId: guardId,
    isDeleted: 0,
    checkIn: { $gte: dayStart, $lte: dayEnd },
  };
  if (excludeAttendanceId) {
    filter._id = { $ne: excludeAttendanceId };
  }
  const existing = await Attendance.exists(filter);
  return !!existing;
}

/** Sends Task Scheduled once per scheduled-task row. */
export async function sendGuardTaskScheduledNotification(options: {
  scheduledTaskId: string;
  guardId: string;
  senderId?: string | null;
}): Promise<boolean> {
  const { scheduledTaskId, guardId, senderId } = options;
  if (!scheduledTaskId || !guardId || !senderId) return false;

  const alreadyNotified = await Notification.exists({
    userId: guardId,
    notificationType: NotificationType.TASK_SCHEDULED,
    taskId: scheduledTaskId,
  });
  if (alreadyNotified) return false;

  await sendNotification({
    senderId,
    recipientId: guardId,
    notificationType: NotificationType.TASK_SCHEDULED,
    taskMongoId: scheduledTaskId,
  });
  return true;
}

/**
 * Scheduled task rows are created around local midnight without a notification.
 * The assignee's first check-in of that day delivers every workable task for the day.
 * Applies to guards and site supervisors.
 */
export async function notifyAssigneeScheduledTasksForDay(options: {
  assigneeId: mongoose.Types.ObjectId | string;
  userType: number;
  companyId?: mongoose.Types.ObjectId | string | null;
  dayStart: Date;
  dayEnd: Date;
}): Promise<void> {
  const assigneeId = String(options.assigneeId);
  const isSite = options.userType === UserType.SITE_SUPERVISOR;
  const tasks = await ScheduledTask.find({
    ...(isSite
      ? { siteSupervisorId: options.assigneeId, userType: UserType.SITE_SUPERVISOR }
      : { guardId: options.assigneeId, userType: UserType.GUARD }),
    isDeleted: 0,
    status: { $in: openTaskStatuses },
    startDate: { $lte: options.dayEnd },
    endDate: { $gte: options.dayStart },
    $or: [{ skipReason: null }, { skipReason: { $exists: false } }],
  })
    .select("_id taskId")
    .populate({ path: "taskId", select: "createdBy" });

  for (const task of tasks) {
    const createdBy = (task.taskId as { createdBy?: mongoose.Types.ObjectId } | null)?.createdBy;
    const senderId = createdBy
      ? String(createdBy)
      : options.companyId
        ? String(options.companyId)
        : null;
    await sendGuardTaskScheduledNotification({
      scheduledTaskId: String(task._id),
      guardId: assigneeId,
      senderId,
    });
  }
}
