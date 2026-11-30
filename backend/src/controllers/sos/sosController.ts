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
import { Guard } from "../../models/guardModel";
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
import {
  getSiteSupervisorAssignedSiteIds,
  getSiteSupervisorUserIdsForSite,
} from "../../utils/helper/siteSupervisorHelper";


const SOS_SENDER_USER_TYPES = [
  UserType.GUARD,
  UserType.SITE_MANAGEMENT,
  UserType.SITE_SUPERVISOR,
];

type IdLike = string | mongoose.Types.ObjectId | mongoose.ObjectId | { toString(): string };

const toObjectId = (value: IdLike) =>
  value instanceof mongoose.Types.ObjectId ? value : new mongoose.Types.ObjectId(String(value));

const getTodayRange = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return { today, tomorrow };
};

/** Resolve a guard's current site: live check-in first, then assigned site. */
const resolveGuardSiteManagementId = async (
  guardUserId: IdLike
): Promise<mongoose.Types.ObjectId | null> => {
  const guardOid = toObjectId(guardUserId);
  const { today, tomorrow } = getTodayRange();
  const [currentAttendance, guardData] = await Promise.all([
    Attendance.findOne({
      userId: guardOid,
      checkIn: { $gte: today, $lt: tomorrow },
      checkOut: null,
      isDeleted: 0,
    }).populate("schedulingId", "siteManagementId"),
    Guard.findOne({ user: guardOid }).select("siteManagementId"),
  ]);

  const fromAttendance = (currentAttendance?.schedulingId as any)?.siteManagementId;
  if (fromAttendance) return toObjectId(fromAttendance);
  if (guardData?.siteManagementId) return toObjectId(guardData.siteManagementId);
  return null;
};

/** Guards assigned to the site or currently checked in on that site. */
const getSameSiteGuardUserIds = async (
  siteManagementId: IdLike,
  companyId: IdLike,
  excludeUserId?: IdLike
): Promise<mongoose.Types.ObjectId[]> => {
  const siteOid = toObjectId(siteManagementId);
  const companyOid = toObjectId(companyId);
  const { today, tomorrow } = getTodayRange();

  const [assignedGuards, checkedInGuards] = await Promise.all([
    Guard.find({
      siteManagementId: siteOid,
      companyId: companyOid,
    }).select("user"),
    Attendance.aggregate([
      {
        $match: {
          checkIn: { $gte: today, $lt: tomorrow },
          checkOut: null,
          isDeleted: 0,
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          pipeline: [{ $project: { siteManagementId: 1 } }],
          as: "scheduling",
        },
      },
      { $unwind: { path: "$scheduling", preserveNullAndEmptyArrays: false } },
      { $match: { "scheduling.siteManagementId": siteOid } },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [
            {
              $match: {
                companyId: companyOid,
                userType: UserType.GUARD,
                isDeleted: 0,
                isActive: 1,
              },
            },
            { $project: { _id: 1 } },
          ],
          as: "user",
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
      { $project: { _id: "$user._id" } },
    ]),
  ]);

  const ids = new Set<string>();
  for (const g of assignedGuards) {
    if (g.user) ids.add(String(g.user));
  }
  for (const g of checkedInGuards) {
    if (g._id) ids.add(String(g._id));
  }
  if (excludeUserId) ids.delete(String(excludeUserId));

  return [...ids].map((id) => toObjectId(id));
};

const getCompanyRoleAndAdminRecipients = async (
  companyId: IdLike
): Promise<Array<{ _id: mongoose.Types.ObjectId; userType: number }>> => {
  const [companyRoles, admins, subAdmins] = await Promise.all([
    User.find({
      companyId: toObjectId(companyId),
      userType: UserType.COMPANY_ROLE,
      isDeleted: 0,
      isActive: 1,
    }).select("_id userType"),
    User.find({ userType: UserType.ADMIN, isDeleted: 0, isActive: 1 }).select("_id userType"),
    User.find({ userType: UserType.SUB_ADMIN, isDeleted: 0, isActive: 1 }).select("_id userType"),
  ]);
  return [...companyRoles, ...admins, ...subAdmins] as Array<{
    _id: mongoose.Types.ObjectId;
    userType: number;
  }>;
};

const buildSosSiteScopeMatch = async (
  userId: IdLike,
  userType: number,
  companyId?: IdLike | null
): Promise<Record<string, unknown>> => {
  const userOid = toObjectId(userId);
  if (userType === UserType.SITE_MANAGEMENT) {
    return { siteManagementId: userOid };
  }
  if (userType === UserType.SITE_SUPERVISOR) {
    const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
      userOid,
      companyId != null ? toObjectId(companyId) : null
    );
    return {
      $or: [
        { siteSupervisorId: userOid },
        ...(assignedSiteIds.length > 0
          ? [{ siteManagementId: { $in: assignedSiteIds } }]
          : []),
      ],
    };
  }
  if (userType === UserType.GUARD) {
    const siteId = await resolveGuardSiteManagementId(userOid);
    return {
      companyId: companyId != null ? toObjectId(companyId) : companyId,
      $or: [
        { userId: userOid },
        ...(siteId ? [{ siteManagementId: siteId }] : []),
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

    const { today } = getTodayRange();

    let siteManagementId: mongoose.Types.ObjectId | string | null = null;
    let siteSupervisorId: mongoose.Types.ObjectId | string | null = null;

    if (senderUser.userType === UserType.SITE_MANAGEMENT) {
      siteManagementId = senderId;
    } else if (senderUser.userType === UserType.SITE_SUPERVISOR) {
      siteSupervisorId = senderId;
      const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
        String(senderId),
        String(senderUser.companyId)
      );
      if (assignedSiteIds.length === 1) {
        siteManagementId = assignedSiteIds[0];
      }
    } else if (senderUser.userType === UserType.GUARD) {
      siteManagementId = await resolveGuardSiteManagementId(String(senderId));
    }

    if (siteManagementId && senderUser.userType !== UserType.SITE_SUPERVISOR) {
      const supervisorIds = await getSiteSupervisorUserIdsForSite(
        String(siteManagementId),
        String(senderUser.companyId)
      );
      if (supervisorIds.length === 1) {
        siteSupervisorId = supervisorIds[0];
      }
    } else if (siteManagementId && senderUser.userType === UserType.SITE_SUPERVISOR) {
      // keep creator as siteSupervisorId; peer supervisors resolved for notify below
    }

    const recipientMap = new Map<string, number>();
    const addRecipient = (id: unknown, type: number) => {
      if (!id) return;
      const key = String(id);
      if (!key || key === String(senderId)) return;
      recipientMap.set(key, type);
    };

    // Shared: Company + company roles + Admin + sub-admin roles
    addRecipient(senderUser.companyId, UserType.COMPANY);
    const companyRoleAndAdmins = await getCompanyRoleAndAdminRecipients(
      String(senderUser.companyId)
    );
    for (const recipient of companyRoleAndAdmins) {
      addRecipient(recipient._id, recipient.userType);
    }

    if (siteManagementId) {
      const [sameSiteGuards, siteSupervisorIds] = await Promise.all([
        getSameSiteGuardUserIds(
          String(siteManagementId),
          String(senderUser.companyId),
          String(senderId)
        ),
        getSiteSupervisorUserIdsForSite(
          String(siteManagementId),
          String(senderUser.companyId)
        ),
      ]);

      if (senderUser.userType === UserType.GUARD) {
        // Guard → same-site guards, site supervisors, site management, company/admin roles
        for (const guardId of sameSiteGuards) {
          addRecipient(guardId, UserType.GUARD);
        }
        for (const supervisorUserId of siteSupervisorIds) {
          addRecipient(supervisorUserId, UserType.SITE_SUPERVISOR);
        }
        addRecipient(siteManagementId, UserType.SITE_MANAGEMENT);
      } else if (senderUser.userType === UserType.SITE_SUPERVISOR) {
        // Site Supervisor → site guards, site management, same-site supervisors, company/admin roles
        for (const guardId of sameSiteGuards) {
          addRecipient(guardId, UserType.GUARD);
        }
        addRecipient(siteManagementId, UserType.SITE_MANAGEMENT);
        for (const supervisorUserId of siteSupervisorIds) {
          addRecipient(supervisorUserId, UserType.SITE_SUPERVISOR);
        }
      } else if (senderUser.userType === UserType.SITE_MANAGEMENT) {
        // Site Management → site supervisors, site guards, company/admin roles (not other SM)
        for (const supervisorUserId of siteSupervisorIds) {
          addRecipient(supervisorUserId, UserType.SITE_SUPERVISOR);
        }
        for (const guardId of sameSiteGuards) {
          addRecipient(guardId, UserType.GUARD);
        }
      }
    }

    const recipientUsers = Array.from(recipientMap.entries()).map(([recipientId, userType]) => ({
      recipientId,
      userType,
    }));

    if (recipientUsers.length === 0) {
      return prepareSuccessResponse(StatusCodes.CREATED, req, res, "sos.sos_send");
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
      responses: [],
    });

    await Promise.all(
      recipientUsers.map(
        async ({ recipientId }) =>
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
          pipeline: [{ $project: { _id: 1, name: 1, profileImage: 1, userType: 1 } }],
          as: "sender",
        },
      },
      { $unwind: { path: "$sender", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "siteManagement",
        },
      },
      { $unwind: { path: "$siteManagement", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "siteSupervisorId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "siteSupervisor",
        },
      },
      { $unwind: { path: "$siteSupervisor", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "companyId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "company",
        },
      },
      { $unwind: { path: "$company", preserveNullAndEmptyArrays: true } },
    ]);
    if (fullSosEntry && fullSosEntry.length > 0) {
      const targetUserIds = [
        senderId.toString(),
        ...recipientUsers.map((r) => r.recipientId.toString()),
      ];
      emitSosUpdate(targetUserIds, { type: "new", data: fullSosEntry[0] });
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
      userType === UserType.SITE_SUPERVISOR ||
      userType === UserType.GUARD
    ) {
      Object.assign(
        matchCondition,
        await buildSosSiteScopeMatch(userId, userType, companyId)
      );
    } else if (userType === UserType.COMPANY_ROLE) {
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
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "siteManagement",
        },
      },
      { $unwind: { path: "$siteManagement", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "siteSupervisorId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "siteSupervisor",
        },
      },
      { $unwind: { path: "$siteSupervisor", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "companyId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "company",
        },
      },
      { $unwind: { path: "$company", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "sitesupervisors",
          let: { siteId: "$siteManagementId", companyId: "$companyId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $in: ["$$siteId", { $ifNull: ["$siteManagementIds", []] }] },
                    { $eq: ["$companyId", "$$companyId"] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "user",
                foreignField: "_id",
                pipeline: [
                  {
                    $match: {
                      userType: UserType.SITE_SUPERVISOR,
                      isDeleted: 0,
                    },
                  },
                  { $project: { _id: 1, name: 1, userType: 1 } },
                ],
                as: "user",
              },
            },
            { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
            { $replaceRoot: { newRoot: "$user" } },
          ],
          as: "siteSupervisors",
        },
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

    // Admin / Sub Admin can reply to any SOS. Others must match company + site scope.
    const isPlatformAdmin =
      userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;

    if (!isPlatformAdmin) {
      const userCompanyId = userType === UserType.COMPANY ? senderId : companyId;
      if (sosEntry.companyId?.toString() !== userCompanyId?.toString()) {
        return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
      }
      if (userType === UserType.SITE_MANAGEMENT) {
        if (sosEntry.siteManagementId?.toString() !== senderId?.toString()) {
          return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
        }
      } else if (userType === UserType.SITE_SUPERVISOR) {
        const assignedSiteIds = await getSiteSupervisorAssignedSiteIds(
          String(senderId),
          companyId != null ? String(companyId) : null
        );
        const isAssignedSite = assignedSiteIds.some(
          (id) => id.toString() === sosEntry.siteManagementId?.toString()
        );
        const isRecordedSupervisor =
          sosEntry.siteSupervisorId?.toString() === senderId?.toString();
        if (!isAssignedSite && !isRecordedSupervisor) {
          return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
        }
      } else if (userType === UserType.GUARD) {
        const guardSiteId = await resolveGuardSiteManagementId(String(senderId));
        const sameSite =
          !!guardSiteId &&
          sosEntry.siteManagementId?.toString() === guardSiteId.toString();
        if (!sameSite) {
          return throwError("error.unauthorized", StatusCodes.FORBIDDEN);
        }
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
      userType === UserType.SITE_SUPERVISOR ||
      userType === UserType.GUARD
    ) {
      Object.assign(
        matchCondition,
        await buildSosSiteScopeMatch(userId, userType, companyId)
      );
    } else if (userType === UserType.COMPANY_ROLE) {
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
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "siteManagement",
        },
      },
      { $unwind: { path: "$siteManagement", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "siteSupervisorId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "siteSupervisor",
        },
      },
      { $unwind: { path: "$siteSupervisor", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "companyId",
          foreignField: "_id",
          pipeline: [{ $project: { _id: 1, name: 1, userType: 1 } }],
          as: "company",
        },
      },
      { $unwind: { path: "$company", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "sitesupervisors",
          let: { siteId: "$siteManagementId", companyId: "$companyId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $in: ["$$siteId", { $ifNull: ["$siteManagementIds", []] }] },
                    { $eq: ["$companyId", "$$companyId"] },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "user",
                foreignField: "_id",
                pipeline: [
                  {
                    $match: {
                      userType: UserType.SITE_SUPERVISOR,
                      isDeleted: 0,
                    },
                  },
                  { $project: { _id: 1, name: 1, userType: 1 } },
                ],
                as: "user",
              },
            },
            { $unwind: { path: "$user", preserveNullAndEmptyArrays: false } },
            { $replaceRoot: { newRoot: "$user" } },
          ],
          as: "siteSupervisors",
        },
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
      userType === UserType.SITE_SUPERVISOR ||
      userType === UserType.GUARD
    ) {
      Object.assign(
        matchCondition,
        await buildSosSiteScopeMatch(userId, userType, companyId)
      );
    } else if (userType === UserType.COMPANY_ROLE) {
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

    const translateOr = (key: string, fallback: string) => {
      const value = t(key);
      return value && value !== key ? value : fallback;
    };

    const getRoleText = (sender: any) => {
      if (!sender) return "-";
      if (sender.roleName) return sender.roleName;
      if (sender.guardTypeTitle) return sender.guardTypeTitle;

      switch (sender.userType) {
        case UserType.ADMIN: return translateOr("roles.admin", "Admin");
        case UserType.SUB_ADMIN: return translateOr("roles.sub_admin", "Sub Admin");
        case UserType.COMPANY: return translateOr("roles.company", "Company");
        case UserType.COMPANY_ROLE: return translateOr("roles.supervisor", "Supervisor");
        case UserType.GUARD: return translateOr("roles.guard", "Employee");
        case UserType.SITE_MANAGEMENT:
          return translateOr(
            "roles.site_management",
            translateOr("site.site_management", "Site Management")
          );
        case UserType.SITE_SUPERVISOR:
          return translateOr(
            "roles.site_supervisor",
            translateOr("site.site_supervisor", "Site Supervisor")
          );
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

