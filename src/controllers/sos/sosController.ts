import { Request, Response } from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { prepareErrorResponse, prepareSuccessResponse, preparePaginationResponse } from "../../utils/handler/responseHandler";
import { NotificationType, UserType } from "../../utils/enum";
import { User } from "../../models/userModel";
import { Attendance } from "../../models/attendanceModel";
import { sendNotification } from "../notification/notificationController";
import { Notification } from "../../models/notificationModel";
import { sos } from "../../models/sosModel";
import { UserPayload } from "../../utils/interface/user";
import { emitSosUpdate } from "../../utils/helper/socketHelper";

export const sosAlertNotification = async (req: Request, res: Response) => {
  try {
    const senderId = (req.user as any)?._id;
    const { address, country, city, state, street, zipcode, coordinates, message } = req.body;
    // Find sender guard and their company ID
    const senderGuard = await User.findOne({
      _id: senderId,
      userType: UserType.GUARD,
      isDeleted: 0,
    }).select("companyId name");

    if (!senderGuard?.companyId) {
      return throwError("notification.Sender_guard_not_found", StatusCodes.NOT_FOUND);
    }

    // Check for SOS activations within the last 5 minutes
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    const activationsCount = await sos.countDocuments({
      userId: senderId,
      createdAt: { $gte: fiveMinutesAgo },
      isDeleted: 0,
    });

    if (activationsCount >= 2 && (!message || message.trim() === "")) {
      return throwError("validation.message_required", StatusCodes.BAD_REQUEST);
    }

    // Get today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find all recipients in parallel
    const [guards, sites, supervisors, admins, subAdmins] = await Promise.all([
      // Find checked-in guards
      User.aggregate([
        {
          $match: {
            companyId: senderGuard.companyId,
            userType: UserType.GUARD,
            isDeleted: 0,
          },
        },
        {
          $lookup: {
            from: "attendances",
            let: { guardId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$userId", "$$guardId"] },
                      { $gte: ["$checkIn", today] },
                      { $lt: ["$checkIn", tomorrow] },
                      { $eq: ["$checkOut", null] },
                      { $eq: ["$isDeleted", 0] },
                    ],
                  },
                },
              },
            ],
            as: "todayAttendance",
          },
        },
        {
          $match: { "todayAttendance.0": { $exists: true } },
        },
        {
          $project: {
            _id: 1,
            name: 1,
            email: 1,
            userType: 1,
            checkInTime: { $arrayElemAt: ["$todayAttendance.checkIn", 0] },
          },
        },
      ]),
      // Find sites
      User.find({
        companyId: senderGuard.companyId,
        userType: UserType.SITES,
        isDeleted: 0,
      }).select("_id name email userType"),
      // Find supervisors
      User.find({
        companyId: senderGuard.companyId,
        userType: UserType.SUPERVISOR,
        isDeleted: 0,
      }).select("_id name email userType"),
      // Find admins
      User.find({
        userType: UserType.ADMIN,
        isDeleted: 0,
      }).select("_id name email userType"),
      // Find sub admins
      User.find({
        userType: UserType.SUB_ADMIN,
        isDeleted: 0,
      }).select("_id name email userType"),
    ]);
    const allRecipients = [...guards, ...sites, ...supervisors, ...admins, ...subAdmins];
    const recipientUsers =
      allRecipients
        ?.filter((recipient) => recipient?._id.toString() !== senderId.toString())
        .map((recipient) => ({
          recipientId: recipient._id.toString(),
          userType: recipient.userType,
        })) || [];

    recipientUsers.push({
      recipientId: senderGuard?.companyId.toString(),
      userType: UserType.COMPANY,
    });

    if (recipientUsers && recipientUsers.length !== 0) {
      let siteId = null;
      const currentAttendance = await Attendance.findOne({
        userId: senderId,
        checkIn: { $gte: today, $lt: tomorrow },
        checkOut: null,
        isDeleted: 0,
      }).populate("schedulingId", "siteId");

      if (currentAttendance && currentAttendance.schedulingId) {
        siteId = (currentAttendance.schedulingId as any).siteId;
      }

      const sosEntry = await sos.create({
        userId: senderId,
        companyId: senderGuard.companyId,
        siteId,
        alertType: "emergency",
        alertTime: today,
        message,
        address: {
          fullAddress: address,
          country,
          state,
          city,
          street,
          zipCode: zipcode,
        },
        location: { type: "Point", coordinates },
        responses: []
      });

      await Promise.all(
        recipientUsers.map(
          async ({ recipientId, userType }) =>
            await sendNotification({
              senderId,
              recipientId,
              notificationType: NotificationType.SOS_NOTIFICATION,
              message,
              address: {
                fullAddress: address,
                country,
                state,
                city,
                street,
                zipCode: zipcode,
              },
              location: { coordinates: coordinates },
              siteId,
              sosId: sosEntry._id,
            })
        )
      );
      const fullSosEntry = await sos.aggregate([
        { $match: { _id: sosEntry._id } },
        {
          $lookup: {
            from: "users",
            localField: "userId",
            foreignField: "_id",
            pipeline: [
              { $project: { _id: 1, name: 1, profileImage: 1, userType: 1 } },
            ],
            as: "sender",
          },
        },
        { $unwind: { path: "$sender", preserveNullAndEmptyArrays: true } },
      ]);
      if (fullSosEntry && fullSosEntry.length > 0) {
        const targetUserIds = [senderId.toString(), ...recipientUsers.map(r => r.recipientId.toString())];
        emitSosUpdate(targetUserIds, { type: "new", data: fullSosEntry[0] });
      }

    }
    return prepareSuccessResponse(StatusCodes.CREATED, req, res, "sos.sos_send");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const sosHistoryList = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType, companyId } = req.user as UserPayload;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;

    let matchCondition: any = {};
    if (userType === UserType.COMPANY) {
      matchCondition.companyId = userId;
    } else if (userType === UserType.SITES) {
      matchCondition.siteId = userId;
    } else if (userType === UserType.SUPERVISOR) {
      matchCondition.companyId = companyId;
    } else if (userType === UserType.GUARD) {
      matchCondition.companyId = companyId;
    }

    const sosData = await sos.aggregate([
      {
        $match: matchCondition,
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "roles",
                localField: "roleId",
                foreignField: "_id",
                as: "roleDetails"
              }
            },
            {
              $unwind: { path: "$roleDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $lookup: {
                from: "guards",
                localField: "_id",
                foreignField: "user",
                pipeline: [
                  {
                    $lookup: {
                      from: "guardtypes",
                      localField: "guardType",
                      foreignField: "_id",
                      as: "guardTypeDetails"
                    }
                  },
                  {
                    $unwind: { path: "$guardTypeDetails", preserveNullAndEmptyArrays: true }
                  }
                ],
                as: "guardDetails"
              }
            },
            {
              $unwind: { path: "$guardDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $project: {
                _id: 1,
                name: 1,
                profileImage: 1,
                userType: 1,
                roleName: "$roleDetails.roleName",
                guardTypeTitle: "$guardDetails.guardTypeDetails.title"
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
        $unwind: {
          path: "$responses",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "responses.userId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "roles",
                localField: "roleId",
                foreignField: "_id",
                as: "roleDetails"
              }
            },
            {
              $unwind: { path: "$roleDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $lookup: {
                from: "guards",
                localField: "_id",
                foreignField: "user",
                pipeline: [
                  {
                    $lookup: {
                      from: "guardtypes",
                      localField: "guardType",
                      foreignField: "_id",
                      as: "guardTypeDetails"
                    }
                  },
                  {
                    $unwind: { path: "$guardTypeDetails", preserveNullAndEmptyArrays: true }
                  }
                ],
                as: "guardDetails"
              }
            },
            {
              $unwind: { path: "$guardDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $project: {
                _id: 1,
                name: 1,
                profileImage: 1,
                userType: 1,
                roleName: "$roleDetails.roleName",
                guardTypeTitle: "$guardDetails.guardTypeDetails.title"
              },
            }
          ],
          as: "responses.user"
        }
      },
      {
        $unwind: {
          path: "$responses.user",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $group: {
          _id: "$_id",
          doc: { $first: "$$ROOT" },
          responses: {
            $push: {
              $cond: [
                { $ifNull: ["$responses._id", false] },
                "$responses",
                "$$REMOVE"
              ]
            }
          }
        }
      },
      {
        $replaceRoot: {
          newRoot: {
            $mergeObjects: [
              "$doc",
              { responses: "$responses" }
            ]
          }
        }
      },
      {
        $sort: { createdAt: -1 }
      },
      {
        $project: {
          updatedAt: 0,
          __v: 0,
        },
      },
      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const data = sosData[0]?.data || [];
    const totalDocuments = sosData[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total: totalDocuments,
      page: page,
      limit: limit,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const addSosResponse = async (req: Request, res: Response) => {
  try {
    const { _id: senderId, userType, companyId } = req.user as UserPayload;
    const { message, sosId } = req.body;

    const sosEntry = await sos.findById(sosId);
    if (!sosEntry) {
      return throwError("sos.sos_not_found", StatusCodes.NOT_FOUND);
    }
    const userCompanyId = userType === UserType.COMPANY ? senderId : companyId;
    if (sosEntry.companyId?.toString() !== userCompanyId?.toString()) {
      return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
    }
    sosEntry.responses.push({
      userId: senderId as any,
      message,
      createdAt: new Date(),
    });

    await sosEntry.save();

    // Send push notification to the original guard
    if (sosEntry.userId.toString() !== senderId.toString()) {
      await sendNotification({
        senderId,
        recipientId: sosEntry.userId,
        notificationType: NotificationType.SOS_RESPONSE,
        message,
        sosId: sosEntry._id,
      });
    }

    const targetUsers = await User.find({
      $or: [
        { companyId: sosEntry.companyId },
        { userType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] } }
      ],
      isDeleted: 0,
    }).select("_id");
    const targetUserIds = targetUsers.map(u => u._id.toString());
    targetUserIds.push(sosEntry.companyId.toString());

    const sender = await User.findById(senderId).select("_id name profileImage userType");
    emitSosUpdate(targetUserIds, {
      type: "reply",
      data: {
        sosId: sosEntry._id,
        reply: {
          userId: senderId,
          message,
          createdAt: new Date(),
          user: sender
        }
      }
    });

    return prepareSuccessResponse(StatusCodes.CREATED, req, res, "sos.response_added");
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const getSosDetails = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType, companyId } = req.user as UserPayload;
    const sosId = req.params.id as string;

    if (!sosId || !mongoose.Types.ObjectId.isValid(sosId)) {
      return throwError("error.invalid_request", StatusCodes.BAD_REQUEST);
    }

    let matchCondition: any = { _id: new mongoose.Types.ObjectId(sosId) };
    if (userType === UserType.COMPANY) {
      matchCondition.companyId = userId;
    } else if (userType === UserType.SITES) {
      matchCondition.siteId = userId;
    } else if (userType === UserType.SUPERVISOR) {
      matchCondition.companyId = companyId;
    } else if (userType === UserType.GUARD) {
      matchCondition.companyId = companyId;
    }

    const sosData = await sos.aggregate([
      {
        $match: matchCondition,
      },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "roles",
                localField: "roleId",
                foreignField: "_id",
                as: "roleDetails"
              }
            },
            {
              $unwind: { path: "$roleDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $lookup: {
                from: "guards",
                localField: "_id",
                foreignField: "user",
                pipeline: [
                  {
                    $lookup: {
                      from: "guardtypes",
                      localField: "guardType",
                      foreignField: "_id",
                      as: "guardTypeDetails"
                    }
                  },
                  {
                    $unwind: { path: "$guardTypeDetails", preserveNullAndEmptyArrays: true }
                  }
                ],
                as: "guardDetails"
              }
            },
            {
              $unwind: { path: "$guardDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $project: {
                _id: 1,
                name: 1,
                profileImage: 1,
                userType: 1,
                roleName: "$roleDetails.roleName",
                guardTypeTitle: "$guardDetails.guardTypeDetails.title"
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
        $unwind: {
          path: "$responses",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "responses.userId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "roles",
                localField: "roleId",
                foreignField: "_id",
                as: "roleDetails"
              }
            },
            {
              $unwind: { path: "$roleDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $lookup: {
                from: "guards",
                localField: "_id",
                foreignField: "user",
                pipeline: [
                  {
                    $lookup: {
                      from: "guardtypes",
                      localField: "guardType",
                      foreignField: "_id",
                      as: "guardTypeDetails"
                    }
                  },
                  {
                    $unwind: { path: "$guardTypeDetails", preserveNullAndEmptyArrays: true }
                  }
                ],
                as: "guardDetails"
              }
            },
            {
              $unwind: { path: "$guardDetails", preserveNullAndEmptyArrays: true }
            },
            {
              $project: {
                _id: 1,
                name: 1,
                profileImage: 1,
                userType: 1,
                roleName: "$roleDetails.roleName",
                guardTypeTitle: "$guardDetails.guardTypeDetails.title"
              },
            }
          ],
          as: "responses.user"
        }
      },
      {
        $unwind: {
          path: "$responses.user",
          preserveNullAndEmptyArrays: true
        }
      },
      {
        $group: {
          _id: "$_id",
          doc: { $first: "$$ROOT" },
          responses: {
            $push: {
              $cond: [
                { $ifNull: ["$responses._id", false] },
                "$responses",
                "$$REMOVE"
              ]
            }
          }
        }
      },
      {
        $replaceRoot: {
          newRoot: {
            $mergeObjects: [
              "$doc",
              { responses: "$responses" }
            ]
          }
        }
      },
      {
        $project: {
          updatedAt: 0,
          __v: 0,
        },
      }
    ]);

    if (!sosData || sosData.length === 0) {
      return throwError("error.not_found", StatusCodes.NOT_FOUND);
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "sos.sos_details_fetch", sosData[0]);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  sosAlertNotification,
  sosHistoryList,
  addSosResponse,
  getSosDetails,
};
