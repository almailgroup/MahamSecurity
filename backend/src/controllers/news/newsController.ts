import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { News } from "../../models/newsModel";
import { User } from "../../models/userModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import { emitNewsUpdate } from "../../utils/helper/socketHelper";
import { Role } from "../../models/roleModel";
import { RoleTemplate } from "../../models/roleTemplateModel";
import { checkUserPermission } from "../../middlewares/userPermission";
import { getCompanyId } from "../../utils/helper/userHelper";
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType, Document as NewsDocumentModel } from "../../models/documentModel";

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function resolveRoleIdsFromRoleCodes(
  roleCodes: string[],
  createdByType: number,
  companyId: string | null
): Promise<Types.ObjectId[]> {
  if (!roleCodes?.length) return [];

  // "all" → broadcast, no role IDs to store
  if (roleCodes.length === 1 && roleCodes[0].toLowerCase() === "all") return [];

  const roleFilter: any = {
    isDeleted: 0,
    roleCode: { $in: roleCodes },
  };

  const isCompanyBased = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(createdByType);

  let roles;
  if (isCompanyBased && companyId) {
    // Company-scoped creators → lookup actual Role documents under this company
    roleFilter.userId = new Types.ObjectId(companyId);
    roles = await Role.find(roleFilter).select("_id");
  } else {
    // Admin / SubAdmin → lookup global RoleTemplate
    roleFilter.status = 1;
    roles = await RoleTemplate.find(roleFilter).select("_id");
  }

  return roles.map((role) => new Types.ObjectId(role._id.toString()));
}

const getLanguageData = (value: any) => ({
  en: value?.en?.trim() ?? "",
  hi: value?.hi?.trim() ?? "",
  ar: value?.ar?.trim() ?? "",
  ur: value?.ur?.trim() ?? "",
});

// ─── Add / Edit News ──────────────────────────────────────────────────────────

export const addOrUpdateNews = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const { _id: userId, userType } = user;
    const { _id, title, description } = req.body;

    // Accept both "document" and "documents" keys from frontend
    const rawDoc = req.body.document ?? req.body.documents;

    // Normalize: frontend may send fileUrl instead of path
    const normalizedDocs = Array.isArray(rawDoc)
      ? rawDoc.map((doc: any) => ({
          ...doc,
          path: doc.path || doc.fileUrl || doc.url || "",
          thumbnail: doc.thumbnail ?? null,
        }))
      : [];

    // Validate: at minimum English fields must be present
    if (!title?.en?.trim() || !description?.en?.trim()) {
      return throwError("news.Title_and_description_are_required", StatusCodes.BAD_REQUEST);
    }

    const targetType = Number(req.body.targetType);
    const isAdminCreator = [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType);
    const targetOwner = isAdminCreator && [true, 1, "1", "true"].includes(req.body.targetOwner);
    const roleCodes: string[] = req.body.roleCodes ?? [];

    // ── Resolve companyId ──────────────────────────────────────────────────
    let companyId: Types.ObjectId | null = null;

    const companyUsers = [
      UserType.COMPANY,
      UserType.COMPANY_ROLE,
      UserType.SITE_SUPERVISOR,
      UserType.GUARD,
    ];

    if (companyUsers.includes(userType)) {
      if (userType === UserType.COMPANY) {
        companyId = new Types.ObjectId(userId.toString());
      } else {
        const loginUser = await User.findById(userId).select("companyId").lean();
        companyId = loginUser?.companyId
          ? new Types.ObjectId(loginUser.companyId.toString())
          : null;
      }
    }

    // roleCodes only relevant when targetType = COMPANY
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
        return throwError("news.Invalid_news_id", StatusCodes.BAD_REQUEST);
      }

      const query: Record<string, any> = { _id, isDeleted: 0 };
      // Scope to company for COMPANY and SUPERVISOR creators
      if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
        query.companyId = companyId;
      }

      const existing = await News.findOne(query);
      if (!existing) {
        return throwError("news.News_not_found", StatusCodes.NOT_FOUND);
      }

      const updateData: Record<string, any> = {};
      if (title) updateData.title = getLanguageData(title);
      if (description) updateData.description = getLanguageData(description);
      if (targetType !== undefined) updateData.targetType = targetType;

      const effectiveTargetType = targetType ?? Number(existing.targetType);
      if (effectiveTargetType === UserType.COMPANY) {
        const codes = roleCodes.filter((c: string) => typeof c === "string" && c.trim() !== "");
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

      const updated = await News.findByIdAndUpdate(_id, { $set: updateData }, { new: true });

      // ── Sync Documents ─────────────────────────────────────────────────
      const existingDocs = await NewsDocumentModel.find({
        news: new Types.ObjectId(_id),
        type: UserDocumentType.NEWS,
        isDeleted: 0,
      });

      if (Array.isArray(rawDoc)) {
        if (normalizedDocs.length > 0) {
          const incomingPaths = normalizedDocs.map((d: any) => d.path).filter(Boolean);
          const docsToDelete = existingDocs.filter((doc) => !incomingPaths.includes(doc.fileUrl));

          if (docsToDelete.length > 0) {
            await uploadHelper.removeDocuments(
              docsToDelete.map((d) => d._id.toString()),
              userId.toString(),
              UserDocumentType.NEWS
            );
          }

          for (const newDoc of normalizedDocs) {
            const match = existingDocs.find((doc) => doc.fileUrl === newDoc.path);
            if (match) {
              await NewsDocumentModel.findByIdAndUpdate(match._id, {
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
                UserDocumentType.NEWS,
                undefined, // taskId
                undefined, // complainId
                undefined, // noteId
                new Types.ObjectId(_id) // newsId
              );
            }
          }
        } else if (existingDocs.length > 0) {
          // Empty array sent → remove all existing docs
          await uploadHelper.removeDocuments(
            existingDocs.map((d) => d._id.toString()),
            userId.toString(),
            UserDocumentType.NEWS
          );
        }
      }

      await emitNewsUpdate({
        action: "updated",
        companyId: existing.companyId?.toString() ?? null,
        news: updated,
      });

      return await prepareSuccessResponse(StatusCodes.OK, req, res, "news.News_updated");
    }

    // ── CREATE ─────────────────────────────────────────────────────────────
    const created = await News.create({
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

    if (normalizedDocs.length > 0) {
      await uploadHelper.createDocuments(
        normalizedDocs,
        new Types.ObjectId(userId.toString()),
        UserDocumentType.NEWS,
        undefined, // taskId
        undefined, // complainId
        undefined, // noteId
        new Types.ObjectId(created._id.toString()) // newsId
      );
    }

    await emitNewsUpdate({
      action: "created",
      companyId: companyId?.toString() ?? null,
      news: created,
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "news.News_created");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// ─── List News ────────────────────────────────────────────────────────────────

export const getNewsList = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const search = (req.query.search as string)?.trim() || "";
    const type = (req.query.type as string) || "created"; // created | assigned
    const status = (req.query.status as string)?.trim() || "all";
    const skip = (page - 1) * limit;
    const statusFilter = status === "all" ? null : status;

    // ── Parallel: permission check (created only) + user fetch ─────────────
    const [_, loginUser]: any = await Promise.all([
      type === "created"
        ? checkUserPermission(userId.toString(), userType, {
          [UserType.SUB_ADMIN]: ["admin_news_create_list"],
          [UserType.COMPANY_ROLE]: ["news_create_list"],
        })
        : Promise.resolve(),
      User.findById(userId).select("companyId roleId").lean(),
    ]);

    if (!loginUser) {
      return prepareErrorResponse(req, res, "User not found", StatusCodes.NOT_FOUND);
    }

    // ── Resolve role info (only needed for assigned list) ──────────────────
    let newsRoleIds: Types.ObjectId[] = [];
    let newsRoleCode: string | null = null;

    if (type !== "created") {
      if (loginUser.roleId) {
        const role = await Role.findById(loginUser.roleId).select("roleCode").lean();
        // Push the company Role _id itself for roleIds matching
        newsRoleIds.push(loginUser.roleId as Types.ObjectId);

        const resolvedCode: string | null = role?.roleCode?.trim() || null;
        if (resolvedCode) {
          newsRoleCode = resolvedCode;
          // Also push matching RoleTemplate _id for cross-reference matching
          const roleTemplate = await RoleTemplate.findOne({ roleCode: resolvedCode })
            .select("_id")
            .lean();
          if (roleTemplate?._id) newsRoleIds.push(roleTemplate._id as Types.ObjectId);
        }
      }

      // Fallback: derive roleCode from UserType enum key name (e.g. 4 → "SUPERVISOR")
      if (!newsRoleCode) {
        const userTypeKey = UserType[userType] as string | undefined;
        if (userTypeKey) {
          newsRoleCode = userTypeKey;
          if (newsRoleIds.length === 0) {
            const roleTemplate = await RoleTemplate.findOne({
              roleCode: { $regex: new RegExp(`^${userTypeKey}$`, "i") },
              isDeleted: 0,
            })
              .select("_id")
              .lean();
            if (roleTemplate?._id) newsRoleIds.push(roleTemplate._id as Types.ObjectId);
          }
        }
      }
    }

    // ── Base query ─────────────────────────────────────────────────────────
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
        // Supervisor / Sites / Guard
        // See all news created under their company
        query.companyId = loginUser.companyId ?? null;
      }
    }

    // ── ASSIGNED LIST ───────────────────────────────────────────────────────
    else {
      if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
        // Admins have no assigned news
        query._id = null;

      } else if (userType === UserType.COMPANY) {
        // Company Owner — only news explicitly targeted to company owners
        query.targetType = UserType.COMPANY;
        query.targetOwner = true;
        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, companyId: null },
          { companyId: new Types.ObjectId(userId.toString()) },
        ];

      } else if (
        userType === UserType.GUARD ||
        userType === UserType.SITE_SUPERVISOR ||
        userType === UserType.SITE_MANAGEMENT
      ) {
        // Employee / site supervisor / site management — match their targetType
        query.targetType = userType;
        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, companyId: null },
          { companyId: loginUser.companyId },
        ];

      } else {
        // Supervisor etc.
        query.targetType = UserType.COMPANY;

        const roleMatchConditions: any[] = [{ roleCodes: "all" }];

        if (newsRoleIds.length > 0) {
          roleMatchConditions.push({ roleIds: { $in: newsRoleIds } });
        }
        if (newsRoleCode) {
          roleMatchConditions.push({
            roleCodes: { $elemMatch: { $regex: new RegExp(`^${newsRoleCode}$`, "i") } },
          });
        }

        query.$or = [
          { createdByType: { $in: [UserType.ADMIN, UserType.SUB_ADMIN] }, companyId: null, $or: roleMatchConditions },
          { companyId: loginUser.companyId, $or: roleMatchConditions },
        ];
      }
    }

    // ── Build final query ──────────────────────────────────────────────────
    const finalQuery = searchCondition ? { $and: [query, searchCondition] } : query;
    if (visibleTo) finalQuery.targetType = visibleTo;
    if (statusFilter) finalQuery.status = statusFilter;

    // ── Parallel: count + list ─────────────────────────────────────────────
    let [total, newsList]: any = await Promise.all([
      News.countDocuments(finalQuery),
      News.find(finalQuery)
        .populate({ path: "createdBy", select: "name email profileImage userType" })
        .populate({ path: "companyId", select: "companyName logo appName" })
        .populate({ path: "roleIds", select: "roleName roleCode" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    // ── Batch: roleCodes → defaultName map ────────────────────────────────
    const allRoleCodes = [
      ...new Set(newsList.flatMap((item: any) => item.roleCodes || [])),
    ];

    const roleTemplates = await RoleTemplate.find({
      roleCode: { $in: allRoleCodes },
      isDeleted: 0,
    })
      .select("roleCode defaultName")
      .lean();

    const roleCodeMap = roleTemplates.reduce((acc: any, role: any) => {
      acc[role.roleCode] = role.defaultName;
      return acc;
    }, {});

    // ── Batch: fetch all documents in one query ────────────────────────────
    const newsIds = newsList.map((n: any) => n._id);

    // Repair docs previously linked to `announcement` by a wrong createDocuments arg order
    if (newsIds.length > 0) {
      await NewsDocumentModel.updateMany(
        {
          type: UserDocumentType.NEWS,
          isDeleted: 0,
          announcement: { $in: newsIds },
          $or: [{ news: null }, { news: { $exists: false } }],
        },
        [{ $set: { news: "$announcement", announcement: "$$REMOVE" } }]
      );
    }

    const allDocs = await NewsDocumentModel.find({
      news: { $in: newsIds },
      type: UserDocumentType.NEWS,
      isDeleted: 0,
    }).lean();

    const docsByNewsId = allDocs.reduce((acc: any, doc: any) => {
      const key = doc.news?.toString?.();
      if (!key) return acc;
      if (!acc[key]) acc[key] = [];
      acc[key].push(doc);
      return acc;
    }, {});

    // ── Single-pass map: attach docs + resolve roleCode names ──────────────
    newsList = newsList.map((item: any) => ({
      ...item,
      document: docsByNewsId[item._id.toString()] || [],
      roleCodes:
        item.targetType === UserType.GUARD ||
        item.targetType === UserType.SITE_SUPERVISOR ||
        item.targetType === UserType.SITE_MANAGEMENT
          ? []
          : (item.roleCodes || []).map((code: string) => roleCodeMap[code] || code),
    }));

    // ── Pagination meta ────────────────────────────────────────────────────
    const meta = {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    };

    return preparePaginationResponse(StatusCodes.OK, req, res, newsList, meta);
  } catch (error: any) {
    return prepareErrorResponse(req, res, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

// ─── Delete News ──────────────────────────────────────────────────────────────

export const deleteNews = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;
    const newsId = req.query.newsId as string;

    if (!newsId || !Types.ObjectId.isValid(newsId)) {
      return throwError("news.Invalid_news_id", StatusCodes.BAD_REQUEST);
    }

    const query: Record<string, any> = { _id: newsId, isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      query.companyId = new Types.ObjectId(userId.toString());
    } else if (userType === UserType.COMPANY_ROLE) {
      const companyId = await getCompanyId(req);
      query.companyId = new Types.ObjectId(companyId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const newsItem = await News.findOne(query);
    if (!newsItem) {
      return throwError("news.News_not_found", StatusCodes.NOT_FOUND);
    }

    newsItem.isDeleted = 1;
    await newsItem.save();

    // Soft-delete all linked documents
    const linkedDocs = await NewsDocumentModel.find({
      news: newsItem._id,
      type: UserDocumentType.NEWS,
      isDeleted: 0,
    })
      .select("_id")
      .lean();

    if (linkedDocs.length > 0) {
      await uploadHelper.removeDocuments(
        linkedDocs.map((d: any) => d._id.toString()),
        userId.toString(),
        UserDocumentType.NEWS
      );
    }

    await emitNewsUpdate({
      action: "deleted",
      companyId: newsItem.companyId?.toString() ?? null,
      news: { _id: newsItem._id },
    });

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "news.News_deleted");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// ─── Toggle News Status ───────────────────────────────────────────────────────

export const toggleNewsStatus = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;
    const newsId = req.query.newsId as string;

    if (!newsId || !Types.ObjectId.isValid(newsId)) {
      return throwError("news.Invalid_news_id", StatusCodes.BAD_REQUEST);
    }

    const query: Record<string, any> = { _id: newsId, isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      query.companyId = new Types.ObjectId(userId.toString());
    } else if (userType === UserType.COMPANY_ROLE) {
      const companyId = await getCompanyId(req);
      query.companyId = new Types.ObjectId(companyId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const newsItem = await News.findOne(query);
    if (!newsItem) {
      return throwError("news.News_not_found", StatusCodes.NOT_FOUND);
    }

    newsItem.status = newsItem.status === 1 ? 2 : 1;
    await newsItem.save();

    const message = newsItem.status === 1 ? "news.News_activated" : "news.News_deactivated";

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
  addOrUpdateNews,
  getNewsList,
  deleteNews,
  toggleNewsStatus,
};
