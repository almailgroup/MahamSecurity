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
import { UserType } from "../../utils/enum";
import { Role } from "../../models/roleModel";
import { RoleTemplate } from "../../models/roleTemplateModel";
import { checkUserPermission } from "../../middlewares/userPermission";
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType, Document as AnnouncementDocumentModel } from "../../models/documentModel";
import { sendAnnouncementNotifications } from "../../utils/helper/notificationHelper";

async function resolveRoleIdsFromRoleCodes(
  roleCodes: string[],
  createdByType: number,
  companyId: string | null
): Promise<Types.ObjectId[]> {
  if (!roleCodes || roleCodes.length === 0) return [];

  const isAll = roleCodes.length === 1 && roleCodes[0].toLowerCase() === "all";
  if (isAll) return [];

  // // Frontend sends ObjectIds directly
  // const objectIds = roleCodes
  //   .filter((code) => Types.ObjectId.isValid(code))
  //   .map((code) => new Types.ObjectId(code));

  // if (objectIds.length > 0 && objectIds.length === roleCodes.length) {
  //   if (createdByType === UserType.COMPANY && companyId) {
  //     const roles = await Role.find({
  //       _id: { $in: objectIds },
  //       userId: new Types.ObjectId(companyId),
  //       isDeleted: 0,
  //     }).select("_id");
  //     return roles.map((r) => r._id);
  //   } else {
  //     const roles = await RoleTemplate.find({
  //       _id: { $in: objectIds },
  //       isDeleted: 0,
  //       status: 1,
  //     }).select("_id");
  //     return roles.map((r) => r._id);
  //   }
  // }

  let roleFilter: any = {
    isDeleted: 0,
    $or: [
      { roleName: { $in: roleCodes.map((code) => new RegExp(`^${code}$`, "i")) } },
      { roleCode: { $in: roleCodes } },
    ],
  };

  if (createdByType === UserType.COMPANY && companyId) {
    roleFilter.userId = new Types.ObjectId(companyId);
    const roles = await Role.find(roleFilter).select("_id");
    return roles.map((role) => new Types.ObjectId(role._id.toString()));
  } else {
    roleFilter.status = 1;
    const roles = await RoleTemplate.find(roleFilter).select("_id");
    return roles.map((role) => new Types.ObjectId(role._id.toString()));
  }
}

// ─── Add / Edit Announcement ──────────────────────────────────────────────────

export const addOrUpdateAnnouncement = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;

    // Accept both "document" and "documents" keys from frontend
    const rawDoc = req.body.document ?? req.body.documents;
    const { _id, title, description } = req.body;
    const announcementDocument = rawDoc;

    const normalizedDocs = Array.isArray(announcementDocument)
      ? announcementDocument.map((doc: any) => ({
        ...doc,
        path: doc.fileUrl || "",
      }))
      : [];

    // Validate title and description for each language separately
    const langs = ['en', 'hi', 'ar', 'ur'] as const;
    for (const lang of langs) {
      if (!title?.[lang]?.trim()) {
        return throwError(
          `announcement.Title_${lang}_required`,
          StatusCodes.BAD_REQUEST
        );
      }
      if (!description?.[lang]?.trim()) {
        return throwError(
          `announcement.Description_${lang}_required`,
          StatusCodes.BAD_REQUEST
        );
      }
    }

    const targetType = Number(req.body.targetType);
    const isAdminCreator =
      userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;
    const targetOwnerFromBody =
      req.body.targetOwner === true ||
      req.body.targetOwner === 1 ||
      req.body.targetOwner === "1" ||
      req.body.targetOwner === "true";
    const targetOwner = isAdminCreator ? targetOwnerFromBody : false;
    const roleCodes: string[] = Array.isArray(req.body.roleCodes)
      ? req.body.roleCodes
      : Array.isArray(req.body.roleCode)
        ? req.body.roleCode
        : [];

    let companyId: Types.ObjectId | null = null;

    if (userType === UserType.COMPANY) {
      companyId = new Types.ObjectId(userId.toString());
    } else if (
      [UserType.SUPERVISOR, UserType.SITES, UserType.GUARD, UserType.PATROLLING, UserType.MAINTENANCE].includes(userType)
    ) {
      const loginUser = await User.findById(userId).select("companyId").lean();
      companyId = loginUser?.companyId
        ? new Types.ObjectId(loginUser.companyId.toString())
        : null;
    }

    const resolvedRoleCodes =
      targetType === UserType.COMPANY
        ? roleCodes.filter((c) => typeof c === "string" && c.trim() !== "")
        : [];

    const resolvedRoleIds = await resolveRoleIdsFromRoleCodes(
      resolvedRoleCodes,
      userType,
      companyId?.toString() ?? null
    );

    // ── UPDATE ─────────────────────────────────────────────────────────────
    if (_id) {
      if (!Types.ObjectId.isValid(_id)) {
        return throwError("announcement.Invalid_announcement_id", StatusCodes.BAD_REQUEST);
      }

      const query: Record<string, any> = { _id, isDeleted: 0 };
      if (userType === UserType.COMPANY) query.companyId = companyId;

      const existing = await Announcement.findOne(query);
      if (!existing) {
        return throwError("announcement.Announcement_not_found", StatusCodes.NOT_FOUND);
      }

      const updateData: Record<string, any> = {};
      if (title) {
        updateData.title = {
          en: title.en?.trim() ?? "",
          hi: title.hi?.trim() ?? "",
          ar: title.ar?.trim() ?? "",
          ur: title.ur?.trim() ?? "",
        };
      }
      if (description) {
        updateData.description = {
          en: description.en?.trim() ?? "",
          hi: description.hi?.trim() ?? "",
          ar: description.ar?.trim() ?? "",
          ur: description.ur?.trim() ?? "",
        };
      }
      if (targetType !== undefined) updateData.targetType = targetType;

      const effectiveTargetType = targetType ?? Number(existing.targetType);
      if (effectiveTargetType === UserType.COMPANY) {
        updateData.targetOwner = targetOwner;
        const codes = roleCodes.filter((c: string) => typeof c === "string" && c.trim() !== "");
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

      const updated = await Announcement.findByIdAndUpdate(_id, { $set: updateData }, { new: true });
      if (normalizedDocs.length > 0) {
        const existingDocs = await AnnouncementDocumentModel.find({
          announcement: new Types.ObjectId(_id),
          type: UserDocumentType.ANNOUNCEMENT,
          isDeleted: 0,
        });

        const incomingPaths = normalizedDocs.map((d: any) => d.path).filter(Boolean);
        const docsToDelete = existingDocs.filter((doc) => !incomingPaths.includes(doc.fileUrl));
        if (docsToDelete.length > 0) {
          await uploadHelper.removeDocuments(
            docsToDelete.map((d) => d._id.toString()),
            userId.toString(),
            UserDocumentType.ANNOUNCEMENT
          );
        }

        for (const newDoc of normalizedDocs) {
          const match = existingDocs.find((doc) => doc.fileUrl === newDoc.path);
          if (match) {
            await AnnouncementDocumentModel.findByIdAndUpdate(match._id, {
              name: newDoc.name,
              fileUrl: newDoc.path,
              fileType: newDoc.type,
              fileSize: newDoc.size,
              thumbnail: newDoc.thumbnail ?? null,
            });
          } else {
            await uploadHelper.createDocuments(
              [newDoc],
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
      } else if (normalizedDocs.length === 0 && Array.isArray(rawDoc)) {
        const existingDocs = await AnnouncementDocumentModel.find({
          announcement: new Types.ObjectId(_id),
          type: UserDocumentType.ANNOUNCEMENT,
          isDeleted: 0,
        });
        if (existingDocs.length > 0) {
          await uploadHelper.removeDocuments(
            existingDocs.map((d) => d._id.toString()),
            userId.toString(),
            UserDocumentType.ANNOUNCEMENT
          );
        }
      }

      // ── SOCKET & PUSH: notify recipients about the update ─────────────────
      const updatedDoc = updated ?? existing;
      const effectiveRoleCodes = (updateData.roleCodes ?? existing.roleCodes ?? []) as string[];
      const effectiveRoleIds = (updateData.roleIds ?? existing.roleIds ?? []) as Types.ObjectId[];
      sendAnnouncementNotifications({
        announcement: {
          _id: updatedDoc._id,
          targetType: updateData.targetType ?? Number(existing.targetType),
          targetOwner: (updateData.targetOwner ?? existing.targetOwner ?? false) as boolean,
          roleCodes: effectiveRoleCodes,
          roleIds: effectiveRoleIds,
          companyId,
          createdByType: userType,
          title: { en: (updateData.title?.en ?? existing.title?.en ?? "") },
        },
        previousAnnouncement: {
          targetType: Number(existing.targetType),
          targetOwner: Boolean(existing.targetOwner),
          roleCodes: (existing.roleCodes ?? []) as string[],
          roleIds: (existing.roleIds ?? []) as Types.ObjectId[],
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

    // ── CREATE ─────────────────────────────────────────────────────────────
    const created = await Announcement.create({
      title: {
        en: title.en?.trim() ?? "",
        hi: title.hi?.trim() ?? "",
        ar: title.ar?.trim() ?? "",
        ur: title.ur?.trim() ?? "",
      },
      description: {
        en: description.en?.trim() ?? "",
        hi: description.hi?.trim() ?? "",
        ar: description.ar?.trim() ?? "",
        ur: description.ur?.trim() ?? "",
      },
      targetType,
      targetOwner: targetType === UserType.COMPANY ? targetOwner : false,
      roleCodes: resolvedRoleCodes,
      roleIds: resolvedRoleIds,
      createdBy: new Types.ObjectId(userId.toString()),
      createdByType: userType,
      companyId,
    });

    if (normalizedDocs.length > 0) {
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

    // ── SEND NOTIFICATIONS ─────────────────────────────────────────────────
    // Fire-and-forget — don't let notification errors block the response
    sendAnnouncementNotifications({
      announcement: {
        _id: created._id,
        targetType,
        targetOwner: targetType === UserType.COMPANY ? targetOwner : false,
        roleCodes: resolvedRoleCodes,
        roleIds: resolvedRoleIds,
        companyId: companyId,
        createdByType: userType,
        title: { en: title.en?.trim() ?? "" },
      },
      senderId: userId,
      senderType: userType,
      action: "created",
      announcementPayload: created,
    }).catch((err) => console.error("Announcement notification error:", err));

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "announcement.Announcement_created");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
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
    const type = (req.query.type as string) || "created"; // created | assigned
    const skip = (page - 1) * limit;

    const statusFilter = status === "all" ? null : status;

    if (type === "created") {
      await checkUserPermission(userId.toString(), userType, {
        [UserType.SUB_ADMIN]: ["admin_announcement_create_list"],
        [UserType.SUPERVISOR]: ["announcement_create_list"],
      });
    }

    const loginUser: any = await User.findById(userId).select("companyId roleId").lean();
    if (!loginUser) {
      return prepareErrorResponse(req, res, "User not found", StatusCodes.NOT_FOUND);
    }

    let announcementRoleIds: Types.ObjectId[] = [];
    let announcementRoleCode: string | null = null;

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

    let query: any = { isDeleted: 0 };

    if (type === "assigned") query.status = 1;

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
    if (type === "created") {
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
        if (userType === UserType.COMPANY) {
          // Company Owner
          query.$or = [
            {
              createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] },
              targetType: UserType.COMPANY,
              companyId: null,
              targetOwner: true,
            },
            {
              createdByType: UserType.COMPANY,
              targetType: UserType.COMPANY,
              companyId: new Types.ObjectId(userId.toString()),
              targetOwner: true,
            },
          ];
        }

        else if (userType === UserType.SUPERVISOR) {
          // Company Roles
          const roleMatchConditions: any[] = [{ roleCodes: "all" }];

          if (announcementRoleIds.length > 0) {
            roleMatchConditions.push({
              roleIds: { $in: announcementRoleIds },
            });
          }

          if (announcementRoleCode) {
            roleMatchConditions.push({
              roleCodes: {
                $elemMatch: {
                  $regex: new RegExp(`^${announcementRoleCode}$`, "i"),
                },
              },
            });
          }

          query.$or = [
            {
              createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] },
              targetType: UserType.COMPANY,
              companyId: null,
              $or: roleMatchConditions,
            },
            {
              createdByType: UserType.COMPANY,
              targetType: UserType.COMPANY,
              companyId: loginUser.companyId,
              $or: roleMatchConditions,
            },
          ];
        }

      } else if (userType === UserType.GUARD) {
        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, targetType: UserType.GUARD, companyId: null },
          { createdByType: UserType.COMPANY, targetType: UserType.GUARD, companyId: loginUser.companyId },
          { createdByType: { $nin: [UserType.ADMIN, UserType.COMPANY] }, targetType: UserType.GUARD, companyId: loginUser.companyId },
        ];

      } else if (userType === UserType.SITES) {
        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, targetType: UserType.SITES, companyId: null },
          { createdByType: UserType.COMPANY, targetType: UserType.SITES, companyId: loginUser.companyId },
          { createdByType: { $nin: [UserType.ADMIN, UserType.COMPANY] }, targetType: UserType.SITES, companyId: loginUser.companyId },
        ];

      } else if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
        query._id = null; // Admins do not have assigned announcements

      } else {
        query.targetType = UserType.COMPANY;
        const roleMatchConditions: any[] = [{ roleCodes: "all" }];
        if (announcementRoleIds.length > 0) roleMatchConditions.push({ roleIds: { $in: announcementRoleIds } });
        if (announcementRoleCode) roleMatchConditions.push({ roleCodes: { $elemMatch: { $regex: new RegExp(`^${announcementRoleCode}$`, "i") } } });

        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, companyId: null, $or: roleMatchConditions },
          { createdByType: UserType.COMPANY, companyId: loginUser.companyId, $or: roleMatchConditions },
          { createdByType: { $nin: [UserType.ADMIN, UserType.COMPANY] }, companyId: loginUser.companyId, $or: roleMatchConditions },
        ];
      }
    }

    const finalQuery = searchCondition ? { $and: [query, searchCondition] } : query;
    if (visibleTo) finalQuery.targetType = visibleTo;
    if (statusFilter) finalQuery.status = statusFilter;

    const total = await Announcement.countDocuments(finalQuery);

    let announcementList = await Announcement.find(finalQuery)
      .populate({ path: "createdBy", select: "name email profileImage userType" })
      .populate({ path: "companyId", select: "companyName logo appName" })
      .populate({ path: "roleIds", select: "roleName roleCode" })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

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

    announcementList = announcementList.map((item: any) => ({
      ...item,
      document: [],
      roleCodes:
        item.targetType === UserType.GUARD ||
          item.targetType === UserType.SITES
          ? []
          : (item.roleCodes || []).map(
            (code: string) => roleCodeMap[code] || code
          ),
    }));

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

    announcementList = announcementList.map((item: any) => ({
      ...item,
      document: docsByAnnouncementId[item._id.toString()] || [],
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
