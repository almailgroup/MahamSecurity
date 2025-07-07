import { Request, Response } from "express";
import { Notification } from "../../models/notificationModel";
import { NotificationType, UserType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { createAndSubscribeNotification, createNotification, deleteAndUnsubscribeNotifcation, firebaseNotification } from "../../utils/helper/notificationHelper";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import { User } from "../../models/userModel";
import { emitNotificationToUser } from "../../utils/helper/socketHelper";
import moment from "moment";
import { ScheduledTask, scheduledTaskModelDoc } from "../../models/scheduledTaskModel";
import { taskModelDoc } from "../../models/taskModel";
import { Leave } from "../../models/leaveModel";

// Send notification
export const sendNotification = async (data: any) => {
  const { notificationType, recipientId, senderId, taskMongoId, userType, senderType, message, address, location, taskStatus, taskTitle, taskDescription, task, guardName, companyName, leaveId, schedulingId } = data;

  let title = "";
  let body = "";
  let notification;
  const receiverData = await User.findOne({ _id: recipientId });
  const senderData = await User.findOne({ _id: senderId });
  switch (Number(notificationType)) {

    case NotificationType.SOS_NOTIFICATION: {
      title = "SOS Alert Triggered!";
      // body = `Guard ${guardName} sent an emergency alert at ${address?.fullAddress}.` + (message ? ` Message: ${message}` : "");
      // body = `SOS Alert from ${guardName}: "${message}" — Please respond immediately at ${address?.fullAddress}.`;
      body = `SOS Alert from ${senderData?.name}: "${message}" — Please respond immediately at ${address?.fullAddress}.`;
      notification = await createNotification({
        userId: recipientId,
        senderId,
        message,
        taskId: taskMongoId,
        notificationType: NotificationType.SOS_NOTIFICATION,
        userType,
        senderType,
        taskStatus,
        address,
        location,
      });
      break;
    }

    case NotificationType.TASK_SCHEDULED: {
      const findTaskScheduled: any = await ScheduledTask.findOne({ _id: taskMongoId }).populate("taskId", "title description").populate("guardId", "name email");
      const schedulingDate = moment(findTaskScheduled.startDate).format('DD-MM-YYYY')
      title = "Task Scheduled";
      // body = `${companyName} has assigned the task "${taskTitle}" to ${guardName} — ${taskDescription} on ${schedulingDate}.`
      body = `${senderData?.name} has assigned the task "${findTaskScheduled?.taskId?.title}" to ${receiverData?.userType == UserType.GUARD ? "you" : findTaskScheduled?.guardId?.name} — ${findTaskScheduled?.taskId?.description} on ${schedulingDate}.`
      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: "New Task Assignment",
        taskId: taskMongoId,
        notificationType: NotificationType.TASK_SCHEDULED,
        userType,
        senderType,
        taskStatus
      });
      break;
    }

    case NotificationType.TASK_STATUS_UPDATE: {
      const findTaskStatus: any = await ScheduledTask.findOne({ _id: taskMongoId }).populate("taskId", "title description").populate("guardId", "name email");
      const statusText =
        taskStatus === 1
          ? "Pending"
          : taskStatus === 2
            ? "In Progress"
            : taskStatus === 3
              ? "Completed"
              : "Canceled";

      title = "Task Status Updated";
      // body = `Task ${taskTitle} updated to ${statusText} by ${guardName}`;
      body = `Task ${findTaskStatus?.taskId?.title} updated to ${statusText} by ${senderData?.name}`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: "Task Status Updated",
        taskId: taskMongoId,
        notificationType: NotificationType.TASK_STATUS_UPDATE,
        userType,
        senderType,
        taskStatus
      });
      break;
    }

    case NotificationType.LEAVE_APPLIED: {
      const leaveData = await Leave.findOne({ _id: leaveId });
      title = "New Leave Request Received";
      body = `${senderData?.name} has submitted a leave request for ${leaveData?.totalDays} days. ${[UserType.COMPANY, UserType.SUPERVISOR].includes(receiverData?.userType) && "Please review the request and take appropriate action."}`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.LEAVE_APPLIED,
        userType,
        senderType,
        leaveId
      });
      break;
    }

    case NotificationType.APPROVE_LEAVE: {
      title = "Leave Application Submitted";
      body = message;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.APPROVE_LEAVE,
        userType,
        senderType,
        leaveId
      });
      break;
    }

    case NotificationType.REJECT_LEAVE: {
      title = "Leave Application Submitted";
      body = message;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.REJECT_LEAVE,
        userType,
        senderType,
        leaveId
      });
      break;
    }

    case NotificationType.SCHEDULING_CREATED: {
      title = "New Scheduling Assigned";
      body = message;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.SCHEDULING_CREATED,
        userType,
        senderType,
        schedulingId
      });
      break;
    }

    default:
      console.warn("Unknown notification type:", notificationType);
      break;
  }

  // Send Firebase push notification
  if (title && body) {
    await firebaseNotification(title, body, notification, recipientId);
  }
};

// Get notification list
async function notificationList(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = (page - 1) * limit;

    const notifications = await Notification.aggregate([
      {
        $match: {
          userId: userId,
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $lookup: {
          from: "users",
          localField: "senderId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                profileImage: 1,
              },
            },
          ],
          as: "sender",
        },
      },
      {
        $unwind: {
          path: "$sender",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "scheduledtasks",
          localField: "taskId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "tasks",
                localField: "taskId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      title: 1,
                      description: 1,
                    },
                  },
                ],
                as: "task",
              },
            },
            {
              $unwind: {
                path: "$task",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "guardId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "guard",
              },
            },
            {
              $unwind: {
                path: "$guard",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                _id: 1,
                startDate: 1,
                endDate: 1,
                status: 1,
                task: 1,
                guard: 1,
              },
            },
          ],
          as: "scheduledTask",
        },
      },
      {
        $unwind: {
          path: "$scheduledTask",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "users",
                localField: "guardId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "guard",
              },
            },
            {
              $unwind: {
                path: "$guard",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "siteId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "site",
              },
            },
            {
              $unwind: {
                path: "$site",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                fromDate: 1,
                toDate: 1,
                isCancel: 1,
                guard: 1,
                site: 1
              },
            },
          ],
          as: "schedulings",
        },
      },
      {
        $unwind: {
          path: "$schedulings",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "leaves",
          localField: "leaveId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "users",
                localField: "userId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "guard",
              },
            },
            {
              $unwind: {
                path: "$guard",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "approvedBy",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "approvedBy",
              },
            },
            {
              $unwind: {
                path: "$approvedBy",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "leaves",
        },
      },
      {
        $unwind: {
          path: "$leaves",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          updatedAt: 0,
          __v: 0,
        },
      },
      {
        $facet: {
          data: [
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
          ],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const data = notifications[0]?.data;
    const totalDocuments = notifications[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total: totalDocuments,
      page: page || 1,
      limit: limit || totalDocuments,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Read notification
async function readNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const notificationId = req.query.notificationId;
    if (
      !notificationId ||
      !mongoose.Types.ObjectId.isValid(notificationId as string)
    ) {
      throwError(
        "notification.Invalid_notification_id",
        StatusCodes.BAD_REQUEST
      );
    }
    const notification = await Notification.findOne({
      _id: notificationId,
      userId: userId,
    });
    if (!notification)
      return throwError(
        "notification.notification_not_found",
        StatusCodes.NOT_FOUND
      );

    notification.isRead = true;
    await notification.save();
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "read",
      payload: { _id: notificationId },
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.read_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Read all notification
async function readAllNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;

    await Notification.updateMany({ userId }, { $set: { isRead: true } });
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "readAll",
    });
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.read_all_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete notification
async function deleteNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const notificationId = req.query.notificationId;
    if (
      !notificationId ||
      !mongoose.Types.ObjectId.isValid(notificationId as string)
    ) {
      throwError(
        "notification.Invalid_notification_id",
        StatusCodes.BAD_REQUEST
      );
    }
    const notification = await Notification.findOne({
      _id: notificationId,
      userId: userId,
    });
    if (!notification)
      return throwError(
        "notification.notification_not_found",
        StatusCodes.NOT_FOUND
      );
    await Notification.findOneAndDelete({ _id: notificationId, userId });
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "delete",
      payload: { _id: notificationId },
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.delete_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete all notification
async function deleteAllNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;

    await Notification.deleteMany({ userId });
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "deleteAll",
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.delete_all_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

async function addPushToken(req: Request, res: Response) {
  try {
    let userId = req.user._id;
    let { pushToken, deviceId } = req.body;
    const notification = pushToken ? true : false;

    await User.updateOne({ _id: userId }, { $set: { notification } })
    if (notification) {
      await createAndSubscribeNotification(userId, pushToken, deviceId);
    } else {
      await deleteAndUnsubscribeNotifcation(userId, deviceId);
    }
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "pushToken.add_push_token_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }

}

export default {
  sendNotification,
  notificationList,
  readNotification,
  readAllNotification,
  deleteNotification,
  deleteAllNotification,
  addPushToken
};
