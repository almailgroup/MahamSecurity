import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { Announcement } from "../../models/announcementModel";
import { User } from "../../models/userModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import { AnnouncementListType, UserType } from "../../utils/enum";
import { Role } from "../../models/roleModel";
import { RoleTemplate } from "../../models/roleTemplateModel";
import { checkUserPermission } from "../../middlewares/userPermission";
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType, Document as AnnouncementDocumentModel } from "../../models/documentModel";
import { sendAnnouncementNotifications } from "../../utils/helper/notificationHelper";
import { getCompanyId } from "../../utils/helper/userHelper";

async function resolveRoleIdsFromRoleCodes(roleCodes: string[], createdByType: number, companyId: string | null): Promise<Types.ObjectId[]> {
  if (!roleCodes?.length) return [];

  if (roleCodes.length === 1 && roleCodes[0].toLowerCase() === "all") {
    return [];
  }

  const roleFilter: any = {
    isDeleted: 0,
    roleCode: { $in: roleCodes },
  };

  const isCompanyBased = [UserType.COMPANY, UserType.COMPANY_ROLE,].includes(createdByType);
  let roles;

  if (isCompanyBased && companyId) {
    roleFilter.userId = new Types.ObjectId(companyId);
    roles = await Role.find(roleFilter).select("_id");
  } else {
    roleFilter.status = 1;
    roles = await RoleTemplate.find(roleFilter).select("_id");
  }
  return roles.map((role) => new Types.ObjectId(role._id.toString()));
}

// ─── Add / Edit Announcement ──────────────────────────────────────────────────

export const addOrUpdateAnnouncement = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const { _id, title, description } = req.body;
    const { _id: userId, userType } = user;
    // Normalize Documents
    const rawDoc = req.body.document;

    const normalizedDocs = Array.isArray(rawDoc)
      ? rawDoc.map((doc: any) => ({
          ...doc,
          path: doc.path || doc.fileUrl || doc.url || "",
          thumbnail: doc.thumbnail || "",
        }))
      : [];

    // Validate Languages
    const langs = ["en", "hi", "ar", "ur"] as const;

    for (const lang of langs) {
      if (!title?.[lang]?.trim()) { return throwError(`announcement.Title_${lang}_required`, StatusCodes.BAD_REQUEST); }
      if (!description?.[lang]?.trim()) { return throwError(`announcement.Description_${lang}_required`, StatusCodes.BAD_REQUEST); }
    }
    // Common Helpers
    const getLanguageData = (value: any) => ({
      en: value?.en?.trim() ?? "",
      hi: value?.hi?.trim() ?? "",
      ar: value?.ar?.trim() ?? "",
      ur: value?.ur?.trim() ?? "",
    });
    const isAdminCreator = [UserType.ADMIN, UserType.SUB_ADMIN,].includes(userType);

    const targetType = Number(req.body.targetType);
    const targetOwner = isAdminCreator && [true, 1, "1", "true"].includes(req.body.targetOwner);
    const roleCodes: string[] = req.body.roleCodes ?? [];

    // Resolve Company Id
    let companyId: Types.ObjectId | null = null;

    const companyUsers = [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_SUPERVISOR, UserType.GUARD];

    if (companyUsers.includes(userType)) {
      if (userType === UserType.COMPANY) {
        companyId = new Types.ObjectId(userId.toString());
      } else {
        const loginUser = await User.findById(userId)
          .select("companyId")
          .lean();

        companyId = loginUser?.companyId
          ? new Types.ObjectId(loginUser.companyId.toString())
          : null;
      }
    }

    // Resolve Roles
    const resolvedRoleCodes = targetType === UserType.COMPANY ? roleCodes.filter(Boolean) : [];
    const resolvedRoleIds = await resolveRoleIdsFromRoleCodes(resolvedRoleCodes, userType, companyId?.toString() ?? null);

    // UPDATE
    if (_id) {
      if (!Types.ObjectId.isValid(_id)) { return throwError("announcement.Invalid_announcement_id", StatusCodes.BAD_REQUEST); }

      const query: any = { _id, isDeleted: 0 };
      if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) query.companyId = companyId;

      const existing = await Announcement.findOne(query);
      if (!existing) { return throwError("announcement.Announcement_not_found", StatusCodes.NOT_FOUND); }

      const updateData: any = {};
      if (title) { updateData.title = getLanguageData(title); }
      if (description) { updateData.description = getLanguageData(description); }
      if (targetType !== undefined) { updateData.targetType = targetType; }

      const effectiveTargetType = targetType ?? Number(existing.targetType);
      if (effectiveTargetType === UserType.COMPANY) {
        const codes = roleCodes.filter(Boolean);
        updateData.targetOwner = targetOwner;
        updateData.roleCodes = codes;
        updateData.roleIds = await resolveRoleIdsFromRoleCodes(
          codes,
          userType,
          existing.companyId?.toString() ?? null
        );
      } else {
        updateData.targetOwner = false;
        updateData.roleCodes = [];
        updateData.roleIds = [];
      }

      // Update Announcement
      const updated = await Announcement.findByIdAndUpdate(_id, { $set: updateData }, { new: true });
      // Sync Documents
      const existingDocs = await AnnouncementDocumentModel.find({
        announcement: new Types.ObjectId(_id),
        type: UserDocumentType.ANNOUNCEMENT,
        isDeleted: 0,
      });
      if (Array.isArray(rawDoc)) {
        if (normalizedDocs.length > 0) {
          const incomingPaths = normalizedDocs.map((doc: any) => doc.path).filter(Boolean);

          const docsToDelete = existingDocs.filter(
            (doc) => !incomingPaths.includes(doc.fileUrl)
          );

          if (docsToDelete.length) {
            await uploadHelper.removeDocuments(
              docsToDelete.map((doc) => doc._id.toString()),
              userId.toString(),
              UserDocumentType.ANNOUNCEMENT
            );
          }
          for (const doc of normalizedDocs) {
            const existingDoc = existingDocs.find((item) => item.fileUrl === doc.path);
            if (existingDoc) {
              await AnnouncementDocumentModel.findByIdAndUpdate(
                existingDoc._id,
                {
                  name: doc.name,
                  fileUrl: doc.path,
                  fileType: doc.type,
                  fileSize: doc.size,
                  thumbnail: doc.thumbnail ?? null,
                }
              );
            } else {
              await uploadHelper.createDocuments(
                [doc],
                new Types.ObjectId(userId.toString()),
                UserDocumentType.ANNOUNCEMENT,
                undefined,
                undefined,
                undefined,
                undefined,
                undefined,
                new Types.ObjectId(_id)
              );
            }
          }
        } else if (existingDocs.length) {
          await uploadHelper.removeDocuments(
            existingDocs.map((doc) => doc._id.toString()),
            userId.toString(),
            UserDocumentType.ANNOUNCEMENT
          );
        }
      }
      // Send Notification
      const updatedDoc = updated ?? existing;
      sendAnnouncementNotifications({
        announcement: {
          _id: updatedDoc._id,
          targetType: updateData.targetType ?? Number(existing.targetType),
          targetOwner: updateData.targetOwner ?? existing.targetOwner ?? false,
          roleCodes: updateData.roleCodes ?? existing.roleCodes ?? [],
          roleIds: updateData.roleIds ?? existing.roleIds ?? [],
          companyId,
          createdByType: userType,
          title: { en: updateData.title?.en ?? existing.title?.en ?? "", },
        },
        previousAnnouncement: {
          targetType: Number(existing.targetType),
          targetOwner: Boolean(existing.targetOwner),
          roleCodes: existing.roleCodes ?? [],
          roleIds: existing.roleIds ?? [],
          companyId: existing.companyId ?? companyId,
          createdByType: existing.createdByType ?? userType,
        },
        senderId: userId,
        senderType: userType,
        action: "updated",
        announcementPayload: updatedDoc,
      }).catch((err) => console.error("Announcement update socket error:", err));

      return await prepareSuccessResponse(StatusCodes.OK, req, res, "announcement.Announcement_updated");
    }

    // CREATE
    const created = await Announcement.create({
      title: getLanguageData(title),
      description: getLanguageData(description),
      targetType,
      targetOwner: targetType === UserType.COMPANY ? targetOwner : false,
      roleCodes: resolvedRoleCodes,
      roleIds: resolvedRoleIds,
      createdBy: new Types.ObjectId(userId.toString()),
      createdByType: userType,
      companyId,
    });
    // Upload Documents
    if (normalizedDocs.length) {
      await uploadHelper.createDocuments(
        normalizedDocs,
        new Types.ObjectId(userId.toString()),
        UserDocumentType.ANNOUNCEMENT,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        new Types.ObjectId(created._id.toString())
      );
    }
    // Send Notification
    sendAnnouncementNotifications({
      announcement: {
        _id: created._id,
        targetType,
        targetOwner: targetType === UserType.COMPANY ? targetOwner : false,
        roleCodes: resolvedRoleCodes,
        roleIds: resolvedRoleIds,
        companyId,
        createdByType: userType,
        title: { en: title.en?.trim() ?? "", },
      },
      senderId: userId,
      senderType: userType,
      action: "created",
      announcementPayload: created,

    }).catch((err) => console.error("Announcement notification error:", err));

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "announcement.Announcement_created");
  } catch (error: any) {
    return await prepareErrorResponse(req, res, error?.message || "error.internal_server_error", error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

// ─── List Announcements ───────────────────────────────────────────────────────

export const getAnnouncementList = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const search = (req.query.search as string)?.trim() || "";
    const status = (req.query.status as string)?.trim() || "all";
    const type = (req.query.type as string) || AnnouncementListType.CREATED; // created | assigned
    const skip = (page - 1) * limit;

    const statusFilter = status === "all" ? null : status;

    const [_, loginUser]: any = await Promise.all([
      type === AnnouncementListType.CREATED
        ? checkUserPermission(userId.toString(), userType, {
          [UserType.SUB_ADMIN]: ["admin_announcement_create_list"],
          [UserType.COMPANY_ROLE]: ["announcement_create_list"],
        })
        : Promise.resolve(),
      User.findById(userId).select("companyId roleId").lean(),
    ]);

    if (!loginUser) {
      return prepareErrorResponse(req, res, "User not found", StatusCodes.NOT_FOUND);
    }

    let announcementRoleIds: Types.ObjectId[] = [];
    let announcementRoleCode: string | null = null;

    if (type !== AnnouncementListType.CREATED) {
      if (loginUser.roleId) {
        const role = await Role.findById(loginUser.roleId).select("roleName roleCode").lean();
        announcementRoleIds.push(loginUser.roleId as Types.ObjectId);
        const resolvedCode: string | null = role?.roleCode?.trim() || null;
        if (resolvedCode) {
          announcementRoleCode = resolvedCode;
          const roleTemplate = await RoleTemplate.findOne({ roleCode: resolvedCode }).select("_id").lean();
          if (roleTemplate?._id) announcementRoleIds.push(roleTemplate._id as Types.ObjectId);
        }
      }

      if (!announcementRoleCode) {
        const userTypeKey = UserType[userType] as string | undefined;
        if (userTypeKey) {
          announcementRoleCode = userTypeKey;
          if (announcementRoleIds.length === 0) {
            const roleTemplate = await RoleTemplate.findOne({
              roleCode: { $regex: new RegExp(`^${userTypeKey}$`, "i") },
              isDeleted: 0,
            }).select("_id").lean();
            if (roleTemplate?._id) announcementRoleIds.push(roleTemplate._id as Types.ObjectId);
          }
        }
      }
    }

    let query: any = { isDeleted: 0 };

    if (type === AnnouncementListType.ASSIGNED) query.status = 1;

    const searchCondition = search
      ? {
        $or: [
          { "title.en": { $regex: search, $options: "i" } },
          { "description.en": { $regex: search, $options: "i" } },
        ],
      }
      : null;

    const visibleTo = req.query.visibleTo ? Number(req.query.visibleTo) : undefined;

    // ── CREATED LIST ────────────────────────────────────────────────────────
    if (type === AnnouncementListType.CREATED) {
      if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
        query.companyId = null;
        query.createdByType = { $in: [UserType.ADMIN, UserType.SUB_ADMIN] };
      } else if (userType === UserType.COMPANY) {
        query.companyId = new Types.ObjectId(userId.toString());
      } else {
        query.companyId = loginUser.companyId ?? null;
      }
    }

    // ── ASSIGNED LIST ────────────────────────────────────────────────────────
    else {
      if (userType === UserType.COMPANY) {
        // Company Owner
        query.targetType = UserType.COMPANY;
        query.targetOwner = true;
        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, companyId: null },
          { createdByType: UserType.COMPANY, companyId: new Types.ObjectId(userId.toString()) },
        ];

      } else if (
        userType === UserType.GUARD ||
        userType === UserType.SITE_SUPERVISOR ||
        userType === UserType.SITE_MANAGEMENT
      ) {
        // Employee / site supervisor / site management
        query.targetType = userType;
        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, companyId: null },
          { companyId: loginUser.companyId },
        ];

      } else if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
        query._id = null; // Admins do not have assigned announcements

      } else {
        // Supervisors and other company roles
        query.targetType = UserType.COMPANY;
        const roleMatchConditions: any[] = [{ roleCodes: "all" }];
        if (announcementRoleIds.length > 0) roleMatchConditions.push({ roleIds: { $in: announcementRoleIds } });
        if (announcementRoleCode) roleMatchConditions.push({ roleCodes: { $elemMatch: { $regex: new RegExp(`^${announcementRoleCode}$`, "i") } } });

        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, companyId: null, $or: roleMatchConditions },
          { companyId: loginUser.companyId, $or: roleMatchConditions },
        ];
      }
    }

    const finalQuery = searchCondition ? { $and: [query, searchCondition] } : query;
    if (visibleTo) finalQuery.targetType = visibleTo;
    if (statusFilter) finalQuery.status = statusFilter;

    let [total, announcementList]: any = await Promise.all([
      Announcement.countDocuments(finalQuery),
      Announcement.find(finalQuery)
        .populate({ path: "createdBy", select: "name email profileImage userType" })
        .populate({ path: "companyId", select: "companyName logo appName" })
        .populate({ path: "roleIds", select: "roleName roleCode" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    // Get all unique role codes
    const allRoleCodes = [
      ...new Set(
        announcementList.flatMap((item: any) => item.roleCodes || [])
      ),
    ];

    // Fetch matching role templates
    const roleTemplates = await RoleTemplate.find({
      roleCode: { $in: allRoleCodes },
      isDeleted: 0,
    })
      .select("roleCode defaultName")
      .lean();

    // Create mapping: roleCode -> defaultName
    const roleCodeMap = roleTemplates.reduce((acc: any, role: any) => {
      acc[role.roleCode] = role.defaultName;
      return acc;
    }, {});

    // Fetch documents for all announcements in one query
    const announcementIds = announcementList.map((n: any) => n._id);
    const allDocs = await AnnouncementDocumentModel.find({
      announcement: { $in: announcementIds },
      type: UserDocumentType.ANNOUNCEMENT,
      isDeleted: 0,
    }).lean();

    const docsByAnnouncementId = allDocs.reduce((acc: any, doc: any) => {
      const key = doc.announcement.toString();
      if (!acc[key]) acc[key] = [];
      acc[key].push(doc);
      return acc;
    }, {});

    // Map list in a single pass
    announcementList = announcementList.map((item: any) => ({
      ...item,
      document: docsByAnnouncementId[item._id.toString()] || [],
      roleCodes:
        item.targetType === UserType.GUARD ||
        item.targetType === UserType.SITE_SUPERVISOR ||
        item.targetType === UserType.SITE_MANAGEMENT
          ? []
          : (item.roleCodes || []).map(
            (code: string) => roleCodeMap[code] || code
          ),
    }));

    const meta = {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    };

    return preparePaginationResponse(StatusCodes.OK, req, res, announcementList, meta);
  } catch (error: any) {
    return prepareErrorResponse(req, res, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

// ─── Delete Announcement ──────────────────────────────────────────────────────

export const deleteAnnouncement = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;
    const announcementId = req.query.announcementId as string;

    if (!announcementId || !Types.ObjectId.isValid(announcementId)) {
      return throwError("announcement.Invalid_announcement_id", StatusCodes.BAD_REQUEST);
    }

    const query: Record<string, any> = { _id: announcementId, isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      query.companyId = new Types.ObjectId(userId.toString());
    } else if (userType === UserType.COMPANY_ROLE) {
      const companyId = await getCompanyId(req);
      query.companyId = new Types.ObjectId(companyId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const announcementItem = await Announcement.findOne(query);
    if (!announcementItem) {
      return throwError("announcement.Announcement_not_found", StatusCodes.NOT_FOUND);
    }

    announcementItem.isDeleted = 1;
    await announcementItem.save();

    // Soft-delete all linked documents
    const linkedDocs = await AnnouncementDocumentModel.find({
      announcement: announcementItem._id,
      type: UserDocumentType.ANNOUNCEMENT,
      isDeleted: 0,
    }).select("_id").lean();

    if (linkedDocs.length > 0) {
      await uploadHelper.removeDocuments(
        linkedDocs.map((d: any) => d._id.toString()),
        userId.toString(),
        UserDocumentType.ANNOUNCEMENT
      );
    }

    // ── SOCKET: notify recipients about deletion ───────────────────────────
    sendAnnouncementNotifications({
      announcement: {
        _id: announcementItem._id,
        targetType: Number(announcementItem.targetType),
        targetOwner: Boolean(announcementItem.targetOwner),
        roleCodes: (announcementItem.roleCodes as string[]) ?? [],
        roleIds: (announcementItem.roleIds as Types.ObjectId[]) ?? [],
        companyId: announcementItem.companyId ? new Types.ObjectId(announcementItem.companyId.toString()) : null,
        createdByType: userType,
        title: { en: (announcementItem.title as any)?.en ?? "" },
      },
      senderId: userId,
      senderType: userType,
      action: "deleted",
      announcementPayload: { _id: announcementItem._id },
    }).catch((err) => console.error("Announcement delete socket error:", err));

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "announcement.Announcement_deleted");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// ─── Toggle Announcement Status ───────────────────────────────────────────────

export const toggleAnnouncementStatus = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;
    const announcementId = req.query.announcementId as string;

    if (!announcementId || !Types.ObjectId.isValid(announcementId)) {
      return throwError("announcement.Invalid_announcement_id", StatusCodes.BAD_REQUEST);
    }

    const query: Record<string, any> = { _id: announcementId, isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      query.companyId = new Types.ObjectId(userId.toString());
    } else if (userType === UserType.COMPANY_ROLE) {
      const companyId = await getCompanyId(req);
      query.companyId = new Types.ObjectId(companyId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const announcementItem = await Announcement.findOne(query);
    if (!announcementItem) {
      return throwError("announcement.Announcement_not_found", StatusCodes.NOT_FOUND);
    }

    announcementItem.status = announcementItem.status === 1 ? 2 : 1;
    await announcementItem.save();

    const message = announcementItem.status === 1
      ? "announcement.Announcement_activated"
      : "announcement.Announcement_deactivated";

    // ── SOCKET: notify recipients about status change ──────────────────────
    sendAnnouncementNotifications({
      announcement: {
        _id: announcementItem._id,
        targetType: Number(announcementItem.targetType),
        targetOwner: Boolean(announcementItem.targetOwner),
        roleCodes: (announcementItem.roleCodes as string[]) ?? [],
        roleIds: (announcementItem.roleIds as Types.ObjectId[]) ?? [],
        companyId: announcementItem.companyId ? new Types.ObjectId(announcementItem.companyId.toString()) : null,
        createdByType: userType,
        title: { en: (announcementItem.title as any)?.en ?? "" },
      },
      senderId: userId,
      senderType: userType,
      action: "statusChanged",
      announcementPayload: { _id: announcementItem._id, status: announcementItem.status },
    }).catch((err) => console.error("Announcement status socket error:", err));

    return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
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
  addOrUpdateAnnouncement,
  getAnnouncementList,
  deleteAnnouncement,
  toggleAnnouncementStatus,
};
