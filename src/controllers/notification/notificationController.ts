import { Request, Response } from "express";
import { INotification, Notification } from "../../models/notificationModel";
import { NotificationType } from "../../utils/enum";
import { UserPayload } from "../../utils/interface/user";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { emitNotificationCount } from "../../utils/helper/notificationHelper";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import { AppString } from "../../utils/common/AppString";

// Send notification
async function sendNotification(data: any) {
  switch (Number(data?.notificationType)) {
    case NotificationType.SOS_NOTIFICATION:
      await Notification.create({
        userId: data.userId,
        senderId: data?.senderId,
        message: data?.message,
        notificationType: NotificationType.SOS_NOTIFICATION,
        address: data?.address,
        location: data?.location,
      });
      break;

    default:
      break;
  }
}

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
              $project: {
                _id: 1,
                startDate: 1,
                endDate: 1,
                status: 1,
                task: 1,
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
    await emitNotificationCount(userId.toString());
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
    await emitNotificationCount(userId.toString());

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
    await emitNotificationCount(userId.toString());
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
    await emitNotificationCount(userId.toString());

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

export default {
  sendNotification,
  notificationList,
  readNotification,
  readAllNotification,
  deleteNotification,
  deleteAllNotification,
};
