import { Request, Response } from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import moment from "moment-timezone";
import { throwError } from "../../utils/handler/errorHandler";
import { prepareErrorResponse, prepareSuccessResponse, preparePaginationResponse } from "../../utils/handler/responseHandler";
import { NotificationType, UserType, ExportFormat } from "../../utils/enum";
import { User } from "../../models/userModel";
import { Attendance } from "../../models/attendanceModel";
import { sendNotification } from "../notification/notificationController";
import { Notification } from "../../models/notificationModel";
import { sos } from "../../models/sosModel";
import { UserPayload } from "../../utils/interface/user";
import { emitSosUpdate } from "../../utils/helper/socketHelper";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { normalizeJoinDateToStoredInstant, normalizeCompanyLocalDayEndToStoredInstant } from "../../utils/helper/attendanceDateHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";
import {
  getExportT,
  resolveExportLanguage,
  exportFileTimestamp,
} from "../../utils/helper/exportLanguageHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";


const SOS_SENDER_USER_TYPES = [
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
];

const buildSosSiteScopeMatch = async (
  userId: string | mongoose.Types.ObjectId | mongoose.ObjectId | { toString(): string },
  userType: number,
  companyId?: string | mongoose.Types.ObjectId | mongoose.ObjectId | { toString(): string } | null
): Promise<Record<string, unknown>> => {
  if (userType === UserType.SITE_MANAGEMENT) {
    return { siteManagementId: userId };
  }
  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
    return {
      $or: [
        { siteSupervisorId: userId },
        ...(assignedSiteIds.length > 0
          ? [{ siteManagementId: { $in: assignedSiteIds } }]
          : []),
      ],
    };
  }
  return {};
};

export const sosAlertNotification = async (req: Request, res: Response) => {
  try {
    const senderId = (req.user as any)?._id;
    const { address, country, city, state, street, zipcode, coordinates, message } = req.body;
    const senderUser = await User.findOne({
      _id: senderId,
      userType: { $in: SOS_SENDER_USER_TYPES },
      isDeleted: 0,
    }).select("companyId name userType");

    if (!senderUser?.companyId) {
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
    const [guards, sites, siteSupervisors, supervisors, admins, subAdmins] = await Promise.all([
      // Find checked-in guards
      User.aggregate([
        {
          $match: {
            companyId: senderUser.companyId,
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
      // Find sites (site management portal logins)
      User.find({
        companyId: senderUser.companyId,
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
      }).select("_id name email userType"),
      // Find site supervisors
      User.find({
        companyId: senderUser.companyId,
        userType: UserType.SITE_SUPERVISOR,
        isDeleted: 0,
      }).select("_id name email userType"),
      // Find company roles
      User.find({
        companyId: senderUser.companyId,
        userType: UserType.COMPANY_ROLE,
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
    const allRecipients = [
      ...guards,
      ...sites,
      ...siteSupervisors,
      ...supervisors,
      ...admins,
      ...subAdmins,
    ];
    const recipientUsers =
      allRecipients
        ?.filter((recipient) => recipient?._id.toString() !== senderId.toString())
        .map((recipient) => ({
          recipientId: recipient._id.toString(),
          userType: recipient.userType,
        })) || [];

    recipientUsers.push({
      recipientId: senderUser.companyId.toString(),
      userType: UserType.COMPANY,
    });

    if (recipientUsers && recipientUsers.length !== 0) {
      let siteManagementId: mongoose.Types.ObjectId | string | null = null;
      let siteSupervisorId: mongoose.Types.ObjectId | string | null = null;

      if (senderUser.userType === UserType.SITE_MANAGEMENT) {
        siteManagementId = senderId;
      } else if (senderUser.userType === UserType.SITE_SUPERVISOR) {
        siteSupervisorId = senderId;
        const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
          senderId,
          senderUser.companyId
        );
        if (assignedSiteIds.length === 1) {
          siteManagementId = assignedSiteIds[0];
        }
      } else {
        const currentAttendance = await Attendance.findOne({
          userId: senderId,
          checkIn: { $gte: today, $lt: tomorrow },
          checkOut: null,
          isDeleted: 0,
        }).populate("schedulingId", "siteManagementId");

        if (currentAttendance && currentAttendance.schedulingId) {
          siteManagementId = (currentAttendance.schedulingId as any).siteManagementId;
        }
      }

      const sosEntry = await sos.create({
        userId: senderId,
        companyId: senderUser.companyId,
        siteManagementId,
        siteSupervisorId,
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
              siteManagementId,
              siteSupervisorId,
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
    } else if (
      userType === UserType.SITE_MANAGEMENT ||
      userType === UserType.SITE_SUPERVISOR
    ) {
      Object.assign(
        matchCondition,
        await buildSosSiteScopeMatch(userId, userType, companyId)
      );
    } else if (userType === UserType.COMPANY_ROLE) {
      matchCondition.companyId = companyId;
    } else if (userType === UserType.GUARD) {
      matchCondition.companyId = companyId;
    }

    const { startDate, endDate } = req.query;
    const companyIdToUse = userType === UserType.COMPANY ? userId : companyId;

    if (startDate && endDate) {
      const companyTimezone = await getCompanyAttendanceTimezone(String(companyIdToUse));
      const filterStart = normalizeJoinDateToStoredInstant(startDate as string, companyTimezone);
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate as string, companyTimezone);
      matchCondition.createdAt = { $gte: filterStart, $lte: filterEnd };
    } else if (startDate) {
      const companyTimezone = await getCompanyAttendanceTimezone(String(companyIdToUse));
      const filterStart = normalizeJoinDateToStoredInstant(startDate as string, companyTimezone);
      matchCondition.createdAt = { $gte: filterStart };
    } else if (endDate) {
      const companyTimezone = await getCompanyAttendanceTimezone(String(companyIdToUse));
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate as string, companyTimezone);
      matchCondition.createdAt = { $lte: filterEnd };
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
    if (sosEntry.userId?.toString() === senderId?.toString()) {
      return throwError("sos.creator_cannot_reply", StatusCodes.FORBIDDEN);
    }
    const userCompanyId = userType === UserType.COMPANY ? senderId : companyId;
    if (sosEntry.companyId?.toString() !== userCompanyId?.toString()) {
      return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
    }
    if (userType === UserType.SITE_MANAGEMENT) {
      if (sosEntry.siteManagementId?.toString() !== senderId?.toString()) {
        return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
      }
    } else if (userType === UserType.SITE_SUPERVISOR) {
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(senderId, companyId);
      const isAssignedSite = assignedSiteIds.some(
        (id) => id.toString() === sosEntry.siteManagementId?.toString()
      );
      const isRecordedSupervisor =
        sosEntry.siteSupervisorId?.toString() === senderId?.toString();
      if (!isAssignedSite && !isRecordedSupervisor) {
        return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
      }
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
    } else if (
      userType === UserType.SITE_MANAGEMENT ||
      userType === UserType.SITE_SUPERVISOR
    ) {
      Object.assign(
        matchCondition,
        await buildSosSiteScopeMatch(userId, userType, companyId)
      );
    } else if (userType === UserType.COMPANY_ROLE) {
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

const formatLocalizedDateTime = (
  dateInput: any,
  timezone: string,
  lng: string
): string => {
  if (!dateInput) return "-";
  try {
    const momentDate = moment(dateInput).tz(timezone);
    if (!momentDate.isValid()) return "-";

    let formatted = momentDate.clone().locale(lng || "en").format("DD-MM-YYYY, hh:mm A");

    if (lng === "ar" || lng === "ur") {
      formatted = formatted.replace(/\bAM\b/g, "ص").replace(/\bPM\b/g, "م");
    }

    return localizeExportDigits(formatted, lng);
  } catch (err) {
    console.error("formatLocalizedDateTime error:", err);
    return "-";
  }
};

const localizeDigitString = (str: string, lng: string): string => localizeExportDigits(str, lng);

export const exportSosHistory = async (req: Request, res: Response) => {
  try {
    const { _id: userId, userType, companyId } = req.user as UserPayload;
    const { startDate, endDate, exportType } = req.query;

    const exportTypeNum = parseInt(exportType as string);
    if (!exportTypeNum || ![ExportFormat.EXCEL, ExportFormat.PDF].includes(exportTypeNum)) {
      return throwError("leave.export.invalid_export_type", StatusCodes.BAD_REQUEST);
    }

    let matchCondition: any = { isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      matchCondition.companyId = userId;
    } else if (
      userType === UserType.SITE_MANAGEMENT ||
      userType === UserType.SITE_SUPERVISOR
    ) {
      Object.assign(
        matchCondition,
        await buildSosSiteScopeMatch(userId, userType, companyId)
      );
    } else if (userType === UserType.COMPANY_ROLE) {
      matchCondition.companyId = companyId;
    } else if (userType === UserType.GUARD) {
      matchCondition.companyId = companyId;
    }

    const companyIdToUse = userType === UserType.COMPANY ? userId : companyId;
    const companyTimezone = await getCompanyAttendanceTimezone(String(companyIdToUse));

    if (startDate && endDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate as string, companyTimezone);
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate as string, companyTimezone);
      matchCondition.createdAt = { $gte: filterStart, $lte: filterEnd };
    } else if (startDate) {
      const filterStart = normalizeJoinDateToStoredInstant(startDate as string, companyTimezone);
      matchCondition.createdAt = { $gte: filterStart };
    } else if (endDate) {
      const filterEnd = normalizeCompanyLocalDayEndToStoredInstant(endDate as string, companyTimezone);
      matchCondition.createdAt = { $lte: filterEnd };
    }

    const alerts = await sos.aggregate([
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
        $project: {
          updatedAt: 0,
          __v: 0,
        },
      },
    ]);

    if (!alerts || alerts.length === 0) {
      return throwError("sos.no_sos_found", StatusCodes.BAD_REQUEST);
    }

    const company = await User.findById(companyIdToUse).lean();
    const companyName = company?.name || "Company System";

    const lng = resolveExportLanguage(req);
    const t = getExportT(req, lng);

    const allTimeStr = t("visitor.all_time") || "All Time";
    const fromStr = t("visitor.date_from") || "from";
    const tillStr = t("visitor.date_till") || "till";
    const formattedDateRange =
      startDate && endDate
        ? `${fromStr} ${startDate} ${tillStr} ${endDate}`
        : allTimeStr;

    const generatedAtStr = localizeDigitString(
      moment().tz(companyTimezone).locale(lng).format("YYYY-MM-DD HH:mm"),
      lng
    );

    const getRoleText = (sender: any) => {
      if (!sender) return "-";
      if (sender.roleName) return sender.roleName;
      if (sender.guardTypeTitle) return sender.guardTypeTitle;
      
      switch (sender.userType) {
        case UserType.ADMIN: return t("roles.admin") || "Admin";
        case UserType.SUB_ADMIN: return t("roles.sub_admin") || "Sub Admin";
        case UserType.COMPANY: return t("roles.company") || "Company";
        case UserType.COMPANY_ROLE: return t("roles.COMPANY_ROLE") || "Supervisor";
        case UserType.GUARD: return t("roles.guard") || "Guard";
        case UserType.SITE_MANAGEMENT:
        case UserType.SITE_SUPERVISOR: return t("roles.site") || "Site";
        default: return "-";
      }
    };

    if (exportTypeNum === ExportFormat.EXCEL) {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(t("sos.sos_report") || "SOS Report");

      sheet.addRow([]);

      const companyRow = sheet.addRow([]);
      companyRow.getCell(2).value = companyName;
      companyRow.getCell(2).font = { bold: true, size: 12 };
      companyRow.getCell(2).alignment = { wrapText: false };

      const subtitleRow = sheet.addRow([]);
      const sosReportStr = t("sos.sos_report") === "sos.sos_report" ? "SOS Alerts Report" : t("sos.sos_report");
      const reportGeneratedOnStr = t("visitor.report_generated_on") || "Report Generated on";
      subtitleRow.getCell(2).value = `${sosReportStr} ${formattedDateRange} - ${reportGeneratedOnStr} ${generatedAtStr}`;
      subtitleRow.getCell(2).font = { size: 10 };
      subtitleRow.getCell(2).alignment = { wrapText: false };

      const totalAlertsStr = t("sos.total_alerts") === "sos.total_alerts" ? "Total SOS Alerts" : t("sos.total_alerts");
      subtitleRow.getCell(6).value = `${totalAlertsStr}: ${alerts.length}`;
      subtitleRow.getCell(6).font = { bold: true, size: 10 };
      subtitleRow.getCell(6).alignment = { horizontal: "right" };

      sheet.addRow([]);
      sheet.addRow([]);

      const headers = [
        "#",
        t("sos.sender_name") === "sos.sender_name" ? "Sender Name" : t("sos.sender_name"),
        t("sos.role") === "sos.role" ? "Role" : t("sos.role"),
        t("sos.message") === "sos.message" ? "Message" : t("sos.message"),
        t("sos.address") === "sos.address" ? "Address" : t("sos.address"),
        t("sos.triggered_at") === "sos.triggered_at" ? "Triggered At" : t("sos.triggered_at"),
      ];

      const headerRow = sheet.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
      headerRow.eachCell((cell: any) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
      });

      sheet.getColumn(1).width = 8;
      sheet.getColumn(2).width = 25;
      sheet.getColumn(3).width = 18;
      sheet.getColumn(4).width = 30;
      sheet.getColumn(5).width = 35;
      sheet.getColumn(6).width = 22;

      sheet.columns.forEach((column: any) => {
        column.alignment = { wrapText: true, vertical: "top" };
      });
      companyRow.getCell(2).alignment = { wrapText: false };
      subtitleRow.getCell(2).alignment = { wrapText: false };

      let idx = 1;
      for (const a of alerts) {
        const triggeredAt = formatLocalizedDateTime(a.createdAt, companyTimezone, lng);
        const senderName = a.sender?.name || "-";
        const role = getRoleText(a.sender);
        const message = a.message || "-";
        const address = a.address?.fullAddress || "-";

        sheet.addRow([
          idx++,
          senderName,
          role,
          message,
          address,
          triggeredAt,
        ]);
      }

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="sos-report-${exportFileTimestamp()}.xlsx"`
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      return res.status(StatusCodes.OK).send(buffer);
    } else {
      // PDF Export
      const transformedAlerts = alerts.map((a: any, idx: number) => {
        const triggeredAt = formatLocalizedDateTime(a.createdAt, companyTimezone, lng);
        const senderName = a.sender?.name || "-";
        const role = getRoleText(a.sender);
        const message = a.message || "-";
        const address = a.address?.fullAddress || "-";

        return {
          rowNumber: localizeDigitString(String(idx + 1), lng),
          senderName,
          role,
          message,
          address,
          triggeredAt,
        };
      });

      const html = await ejs.renderFile(
        require("path").join(__dirname, "../../views/sosReport.ejs"),
        {
          alerts: transformedAlerts,
          alertsCount: localizeDigitString(String(alerts.length), lng),
          companyName,
          dateFilter: formattedDateRange,
          generatedAt: generatedAtStr,
          titleText: t("sos.sos_report") === "sos.sos_report" ? "SOS Alerts Report" : t("sos.sos_report"),
          reportText: t("sos.sos_report") === "sos.sos_report" ? "SOS Alerts Report" : t("sos.sos_report"),
          generatedOnText: t("visitor.report_generated_on") || "Generated on",
          totalText: t("sos.total_alerts") === "sos.total_alerts" ? "Total SOS Alerts" : t("sos.total_alerts"),
          noRecordsText: t("sos.no_sos_found") || "No SOS alerts found",
          headers: {
            senderName: t("sos.sender_name") === "sos.sender_name" ? "Sender Name" : t("sos.sender_name"),
            role: t("sos.role") === "sos.role" ? "Role" : t("sos.role"),
            message: t("sos.message") === "sos.message" ? "Message" : t("sos.message"),
            address: t("sos.address") === "sos.address" ? "Address" : t("sos.address"),
            triggeredAt: t("sos.triggered_at") === "sos.triggered_at" ? "Triggered At" : t("sos.triggered_at"),
          }
        }
      );

      const browser = await launchPuppeteerBrowser();
      const pdfPage = await browser.newPage();
      await pdfPage.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await pdfPage.pdf({
        format: "A4",
        landscape: false,
        printBackground: true,
      });
      await browser.close();

      res.setHeader(
        "Content-Disposition",
        `attachment; filename="sos-report-${exportFileTimestamp()}.pdf"`
      );
      res.setHeader("Content-Type", "application/pdf");
      return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
    }
  } catch (error: any) {
    return await prepareErrorResponse(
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
  exportSosHistory,
};

