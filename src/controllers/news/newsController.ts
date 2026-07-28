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
import uploadHelper from "../../utils/helper/uploadHelper";
import { UserDocumentType, Document as NewsDocumentModel } from "../../models/documentModel";


async function resolveRoleIdsFromRoleCodes(
  roleCodes: string[],
  createdByType: number,
  companyId: string | null
): Promise<Types.ObjectId[]> {
  if (!roleCodes || roleCodes.length === 0) return [];

  // isAll case → store nothing
  const isAll =
    roleCodes.length === 1 && roleCodes[0].toLowerCase() === "all";

  if (isAll) return [];

  let roleFilter: any = {
    isDeleted: 0,
    $or: [
      {
        roleName: {
          $in: roleCodes.map((code) => new RegExp(`^${code}$`, "i")),
        },
      },
      {
        roleCode: {
          $in: roleCodes,
        },
      },
    ],
  };

  // Company login → only own company's roles
  if (createdByType === UserType.COMPANY && companyId) {
    roleFilter.userId = new Types.ObjectId(companyId);
  } else {
    // Admin → only active role templates
    roleFilter.status = 1;
  }

  const roles = await RoleTemplate.find(roleFilter).select("_id");

  return roles.map((role) => new Types.ObjectId(role._id.toString()));
}

// ─── Add / Edit News ──────────────────────────────────────────────────────────

export const addOrUpdateNews = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;
    // Accept both "document" and "documents" keys from frontend
    const rawDoc = req.body.document ?? req.body.documents;
    const { _id, title, description } = req.body;
    const newsDocument = rawDoc;

    // Normalize: frontend may send fileUrl instead of path
    const normalizedDocs = Array.isArray(newsDocument)
      ? newsDocument.map((doc: any) => ({
        ...doc,
        path: doc.path || doc.fileUrl || "",
      }))
      : [];
    console.log("normalizedDocs", normalizedDocs);


    if (!title?.en?.trim() || !description?.en?.trim()) {
      return throwError(
        "news.Title_and_description_are_required",
        StatusCodes.BAD_REQUEST
      );
    }
    const targetType = Number(req.body.targetType);
    const roleCodes: string[] = Array.isArray(req.body.roleCodes)
      ? req.body.roleCodes
      : Array.isArray(req.body.roleCode)
        ? req.body.roleCode
        : [];

    console.log("[News] body:", JSON.stringify({ targetType, roleCodes, rawRoleCodes: req.body.roleCodes, rawRoleCode: req.body.roleCode }));

    let companyId: Types.ObjectId | null = null;

    if (userType === UserType.COMPANY) {
      companyId = new Types.ObjectId(userId.toString());
    } else if (
      [
        UserType.SUPERVISOR,
        UserType.SITES,
        UserType.GUARD,
        UserType.PATROLLING,
        UserType.MAINTENANCE,
      ].includes(userType)
    ) {
      const loginUser = await User.findById(userId)
        .select("companyId")
        .lean();

      companyId = loginUser?.companyId
        ? new Types.ObjectId(loginUser.companyId.toString())
        : null;
    }

    // roleCodes store only when targetType = COMPANY (3), else empty
    const resolvedRoleCodes =
      targetType === UserType.COMPANY
        ? roleCodes.filter((c) => typeof c === "string" && c.trim() !== "")
        : [];

    // Resolve userIds from roleCodes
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
      if (userType === UserType.COMPANY) {
        query.companyId = companyId;
      }

      const existing = await News.findOne(query);
      if (!existing) {
        return throwError("news.News_not_found", StatusCodes.NOT_FOUND);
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
      if (effectiveTargetType === UserType.COMPANY && roleCodes.length > 0) {
        const codes = roleCodes.filter((c: string) => typeof c === "string" && c.trim() !== "");
        updateData.roleCodes = codes;
        updateData.roleIds = await resolveRoleIdsFromRoleCodes(
          codes,
          userType,
          existing.companyId?.toString() ?? null
        );
      } else {
        updateData.roleCodes = [];
        updateData.roleIds = [];
      }

      const updated = await News.findByIdAndUpdate(_id, { $set: updateData }, { new: true });

      // ── Document flow (same as note) ──────────────────────────────────────
      if (normalizedDocs.length > 0) {
        const existingDocs = await NewsDocumentModel.find({
          news: new Types.ObjectId(_id),
          type: UserDocumentType.NEWS,
          isDeleted: 0,
        });

        // Soft-delete docs not in new list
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
              undefined,
              undefined,
              undefined,
              new Types.ObjectId(_id)
            );
          }
        }
      } else if (normalizedDocs.length === 0 && Array.isArray(rawDoc)) {
        // Empty array sent → remove all existing docs
        const existingDocs = await NewsDocumentModel.find({
          news: new Types.ObjectId(_id),
          type: UserDocumentType.NEWS,
          isDeleted: 0,
        });
        if (existingDocs.length > 0) {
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
      roleCodes: resolvedRoleCodes,
      roleIds: resolvedRoleIds,
      createdBy: new Types.ObjectId(userId.toString()),
      createdByType: userType,
      companyId: companyId,
    });

    // Store documents in Document table
    if (normalizedDocs.length > 0) {
      await uploadHelper.createDocuments(
        normalizedDocs,
        new Types.ObjectId(userId.toString()),
        UserDocumentType.NEWS,
        undefined,
        undefined,
        undefined,
        new Types.ObjectId(created._id.toString())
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
    console.log("userId userType", userId, userType);

    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const search = (req.query.search as string)?.trim() || "";
    const type = (req.query.type as string) || "created"; // created | assigned
    const status = (req.query.status as string)?.trim() || "all";
    const skip = (page - 1) * limit;
    const statusFilter = status === "all" ? null : status;
    // Permission check only for "created" list — assigned list is open to all
    if (type === "created") {
      await checkUserPermission(userId.toString(), userType, {
        [UserType.SUB_ADMIN]: ["admin_news_create_list"],
        [UserType.SUPERVISOR]: ["news_create_list"],
      });
    }

    /** * Login User Details * CompanyId & RoleId will be required for assigned news */
    const loginUser = await User.findById(userId)
      .select("companyId roleId")
      .lean();

    if (!loginUser) {
      return prepareErrorResponse(
        req,
        res,
        "User not found",
        StatusCodes.NOT_FOUND
      );
    }
    /**
     * Login User Role -> RoleCode -> RoleTemplate Id
     * Both newsRoleCode (string) and newsRoleId (ObjectId) are fetched
     * so we can match news assigned via roleCodes[] OR roleIds[]
     *
     * Fallback: if Role.roleCode is null, derive roleCode from UserType enum key
     * e.g. UserType.SUPERVISOR (4) → "SUPERVISOR"
     */
    let newsRoleId: any = null;
    let newsRoleCode: string | null = null;

    if (loginUser.roleId) {
      const role = await Role.findById(loginUser.roleId)
        .select("roleCode roleName")
        .lean();

      // Use roleCode if set, else fallback to roleName (company-defined), else derive from userType
      const resolvedCode: string | null =
        role?.roleCode?.trim() || null;

      if (resolvedCode) {
        newsRoleCode = resolvedCode;

        const roleTemplate = await RoleTemplate.findOne({
          roleCode: resolvedCode,
        })
          .select("_id")
          .lean();

        newsRoleId = roleTemplate?._id || null;
      }
    }

    // Fallback: derive roleCode from UserType enum key name (e.g. 4 → "SUPERVISOR")
    if (!newsRoleCode) {
      const userTypeKey = UserType[userType] as string | undefined;
      if (userTypeKey) {
        newsRoleCode = userTypeKey; // e.g. "SUPERVISOR", "PATROLLING", "MAINTENANCE"

        // Also try to find RoleTemplate by this derived code
        if (!newsRoleId) {
          const roleTemplate = await RoleTemplate.findOne({
            roleCode: { $regex: new RegExp(`^${userTypeKey}$`, "i") },
            isDeleted: 0,
          })
            .select("_id")
            .lean();

          newsRoleId = roleTemplate?._id || null;
        }
      }
    }

    console.log("newsRoleId", newsRoleId, "newsRoleCode", newsRoleCode);

    /** * Base Query */
    let query: any = {
      isDeleted: 0,
    };

    // assigned list → only active news
    if (type === "assigned") {
      query.status = 1;
    }

    // Search condition — stored separately, merged via $and later
    const searchCondition = search
      ? {
        $or: [
          { "title.en": { $regex: search, $options: "i" } },
          { "description.en": { $regex: search, $options: "i" } },
        ],
      }
      : null;

    const visibleTo = req.query.visibleTo
      ? Number(req.query.visibleTo)
      : undefined;

    /**********************************************************************
     *
     * CREATED LIST
     *
     *********************************************************************/
    if (type === "created") {

      /**
       * Admin / Sub-Admin
       * Admin sees: own created + sub-admin created (companyId = null)
       */
      if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
        query.companyId = null;
        query.createdByType = { $in: [UserType.ADMIN, UserType.SUB_ADMIN] };
      }

      /**
       * Company Login
       * Company sees: all news created under their company
       * (by company itself, supervisor, patrolling, maintenance, sites, guard)
       */
      else if (userType === UserType.COMPANY) {
        query.companyId = new Types.ObjectId(userId.toString());
      }

      /**
       * Supervisor / Patrolling / Maintenance / Sites / Guard
       * Can see all news created under their company
       * (same companyId — includes company + other roles of same company)
       */
      else {
        query.companyId = loginUser.companyId ?? null;
      }

    }

    /**********************************************************************
     *
     * ASSIGNED LIST
     *
     *********************************************************************/
    else {

      /**
       * Company Login
       */
      if (userType === UserType.COMPANY) {

        query.createdByType = {
          $in: [UserType.ADMIN, UserType.SUB_ADMIN],
        };

        query.targetType = UserType.COMPANY;

        query.companyId = null;

        query.$or = [

          /** * Admin created for ALL company users */
          {
            roleCodes: "all",
          },
        ];

      }

      /** * Guard Login */
      else if (userType === UserType.GUARD) {

        query.$or = [

          /** * Admin created * All Guards */
          {
            createdByType: {
              $in: [UserType.ADMIN, UserType.SUB_ADMIN],
            },
            targetType: UserType.GUARD,
            companyId: null,
          },

          /**  * Company created * Same Company Guards */
          {
            createdByType: UserType.COMPANY,
            targetType: UserType.GUARD,
            companyId: loginUser.companyId,
          },

          /**
           * Supervisor / other roles created * Same Company Guards
           * (Non-Admin, Non-Company creators who belong to same company)
           */
          {
            createdByType: {
              $nin: [UserType.ADMIN, UserType.COMPANY],
            },
            targetType: UserType.GUARD,
            companyId: loginUser.companyId,
          },

        ];

      }

      /** * Site Login */
      else if (userType === UserType.SITES) {

        query.$or = [

          /** * Admin created * All Sites */
          {
            createdByType: {
              $in: [UserType.ADMIN, UserType.SUB_ADMIN],
            },
            targetType: UserType.SITES,
            companyId: null,
          },
          /** * Company created * Same Company Sites */
          {
            createdByType: UserType.COMPANY,
            targetType: UserType.SITES,
            companyId: loginUser.companyId,
          },

          /**
           * Supervisor / other roles created * Same Company Sites
           */
          {
            createdByType: {
              $nin: [UserType.ADMIN, UserType.COMPANY],
            },
            targetType: UserType.SITES,
            companyId: loginUser.companyId,
          },

        ];

      }

      /** * Supervisor / Patrolling / Maintenance etc. * Company Target */
      else {

        query.targetType = UserType.COMPANY;

        // Build role match conditions — match by roleIds (ObjectId) OR roleCodes (string)
        // This handles both cases: news stored with roleIds and/or roleCodes
        const roleMatchConditions: any[] = [
          { roleCodes: "all" },
        ];

        // Match by RoleTemplate ObjectId (stored in roleIds[])
        if (newsRoleId) {
          roleMatchConditions.push({ roleIds: newsRoleId });
        }

        // Match by roleCode string — case-insensitive regex to cover
        // "SUPERVISOR", "supervisor", "Supervisor" stored in roleCodes[]
        if (newsRoleCode) {
          roleMatchConditions.push({
            roleCodes: { $elemMatch: { $regex: new RegExp(`^${newsRoleCode}$`, "i") } },
          });
        }

        query.$or = [

          /** * Admin created * All/Selected Roles (companyId = null) */
          {
            createdByType: {
              $in: [UserType.ADMIN, UserType.SUB_ADMIN],
            },
            companyId: null,
            $or: roleMatchConditions,
          },

          /** * Company created * All/Selected Roles (same company) */
          {
            createdByType: UserType.COMPANY,
            companyId: loginUser.companyId,
            $or: roleMatchConditions,
          },

          /**
           * Supervisor / other roles created * All/Selected Roles * Same Company
           */
          {
            createdByType: { $nin: [UserType.ADMIN, UserType.COMPANY] },
            companyId: loginUser.companyId,
            $or: roleMatchConditions,
          },

        ];

        console.log("[News Supervisor Assigned] newsRoleCode:", newsRoleCode, "newsRoleId:", newsRoleId?.toString());
        console.log("[News Supervisor Assigned] roleMatchConditions:", JSON.stringify(roleMatchConditions));

      }

    }

    /**********************************************************************
  *
  * Get Total Count
  *
  *********************************************************************/
    // Merge search condition into query using $and to avoid $or conflict
    const finalQuery = searchCondition
      ? { $and: [query, searchCondition] }
      : query;

    if (visibleTo) {
      finalQuery.targetType = visibleTo;
    }
    if (statusFilter) {
      finalQuery.status = statusFilter;
    }

    const total = await News.countDocuments(finalQuery);

    /**********************************************************************
     *
     * Get News List
     *
     *********************************************************************/
    let newsList = await News.find(finalQuery)

      /**
       * Created By Details
       */
      .populate({
        path: "createdBy",
        select: "name email profileImage userType",
      })

      /**
       * Company Details
       */
      .populate({
        path: "companyId",
        select: "companyName logo appName",
      })

      /**
       * Selected Roles
       */
      .populate({
        path: "roleIds",
        select: "roleName roleCode",
      })

      /**
       * Latest News First
       */
      .sort({
        createdAt: -1,
      })

      /**
       * Pagination
       */
      .skip(skip)
      .limit(limit)

      /**
       * Convert mongoose document into object
       */
      .lean();

    /**********************************************************************
     *
     * Remove unwanted role data
     *
     * Guard & Site target doesn't need roles
     *
     *********************************************************************/

    // Get all unique role codes
    const allRoleCodes = [
      ...new Set(
        newsList.flatMap((item: any) => item.roleCodes || [])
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

    newsList = newsList.map((item: any) => ({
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

    // Fetch documents for all news in one query
    const newsIds = newsList.map((n: any) => n._id);
    const allDocs = await NewsDocumentModel.find({
      news: { $in: newsIds },
      type: UserDocumentType.NEWS,
      isDeleted: 0,
    }).lean();

    const docsByNewsId = allDocs.reduce((acc: any, doc: any) => {
      const key = doc.news.toString();
      if (!acc[key]) acc[key] = [];
      acc[key].push(doc);
      return acc;
    }, {});

    newsList = newsList.map((item: any) => ({
      ...item,
      document: docsByNewsId[item._id.toString()] || [],
    }));

    /**********************************************************************
     *
     * Pagination Meta
     *
     *********************************************************************/
    const meta = {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    };

    /**********************************************************************
     *
     * Success Response
     *
     *********************************************************************/
    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      newsList,
      meta
    );

  } catch (error: any) {

    return prepareErrorResponse(
      req,
      res,
      error.message,
      StatusCodes.INTERNAL_SERVER_ERROR
    );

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
    } else if (
      ![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)
    ) {
      // Supervisor / Patrolling / Maintenance / Sites / Guard
      // Can only delete their own news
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
    }).select("_id").lean();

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
    } else if (
      ![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)
    ) {
      // Supervisor / Patrolling / Maintenance / Sites / Guard
      // Can only toggle their own news
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const newsItem = await News.findOne(query);
    if (!newsItem) {
      return throwError("news.News_not_found", StatusCodes.NOT_FOUND);
    }

    // Toggle: 1 → 2, 2 → 1
    newsItem.status = newsItem.status === 1 ? 2 : 1;
    await newsItem.save();

    const message =
      newsItem.status === 1 ? "news.News_activated" : "news.News_deactivated";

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
