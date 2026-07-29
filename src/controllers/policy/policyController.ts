import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { Policy } from "../../models/policyModel";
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
import { UserDocumentType, Document as PolicyDocumentModel } from "../../models/documentModel";
import { sendPolicyNotifications } from "../../utils/helper/notificationHelper";
import { PolicyTemplate } from "../../models/policyTemplateModel";
import { getCompanyId } from "../../utils/helper/userHelper";

async function resolveRoleIdsFromRoleCodes(
  roleCodes: string[],
  createdByType: number,
  companyId: string | null
): Promise<Types.ObjectId[]> {
  if (!roleCodes || roleCodes.length === 0) return [];

  const isAll = roleCodes.length === 1 && roleCodes[0].toLowerCase() === "all";
  if (isAll) return [];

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

// ─── Add / Edit Policy ────────────────────────────────────────────────────────

export const addOrUpdatePolicy = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;

    // Accept both "document" and "documents" keys from frontend
    const rawDoc = req.body.document ?? req.body.documents;
    const { _id, title, description, policyTemplate } = req.body;
    const policyDocument = rawDoc;

    const normalizedDocs = Array.isArray(policyDocument)
      ? policyDocument.map((doc: any) => ({
        ...doc,
        path: doc.fileUrl || "",
      }))
      : [];

    // Validate title and description for each language separately
    const langs = ["en", "hi", "ar", "ur"] as const;
    for (const lang of langs) {
      if (!title?.[lang]?.trim()) {
        return throwError(`policy.Title_${lang}_required`, StatusCodes.BAD_REQUEST);
      }
      if (!description?.[lang]?.trim()) {
        return throwError(`policy.Description_${lang}_required`, StatusCodes.BAD_REQUEST);
      }
    }

    let policyTemplateId: Types.ObjectId | null = null;
    if (policyTemplate) {
      if (Types.ObjectId.isValid(policyTemplate)) {
        policyTemplateId = new Types.ObjectId(policyTemplate);
      } else {
        const policyTemplateData = await PolicyTemplate.findOne({
          policyCode: policyTemplate,
          isDeleted: 0,
        }).select("_id");
        if (policyTemplateData) {
          policyTemplateId = new Types.ObjectId(policyTemplateData._id.toString());
        }
      }
    }

    const targetType = Number(req.body.targetType);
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
        return throwError("policy.Invalid_policy_id", StatusCodes.BAD_REQUEST);
      }

      const query: Record<string, any> = { _id, isDeleted: 0 };
      if (userType === UserType.COMPANY) query.companyId = companyId;

      const existing = await Policy.findOne(query);
      if (!existing) {
        return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);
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
      if (policyTemplate !== undefined) {
        updateData.policyTemplate = policyTemplateId;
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

      const updated = await Policy.findByIdAndUpdate(_id, { $set: updateData }, { new: true });

      if (normalizedDocs.length > 0) {
        const existingDocs = await PolicyDocumentModel.find({
          policy: new Types.ObjectId(_id),
          type: UserDocumentType.POLICY,
          isDeleted: 0,
        });

        const incomingPaths = normalizedDocs.map((d: any) => d.path).filter(Boolean);
        const docsToDelete = existingDocs.filter((doc) => !incomingPaths.includes(doc.fileUrl));
        if (docsToDelete.length > 0) {
          await uploadHelper.removeDocuments(
            docsToDelete.map((d) => d._id.toString()),
            userId.toString(),
            UserDocumentType.POLICY
          );
        }

        for (const newDoc of normalizedDocs) {
          const match = existingDocs.find((doc) => doc.fileUrl === newDoc.path);
          if (match) {
            await PolicyDocumentModel.findByIdAndUpdate(match._id, {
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
              UserDocumentType.POLICY,
              undefined,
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
        const existingDocs = await PolicyDocumentModel.find({
          policy: new Types.ObjectId(_id),
          type: UserDocumentType.POLICY,
          isDeleted: 0,
        });
        if (existingDocs.length > 0) {
          await uploadHelper.removeDocuments(
            existingDocs.map((d) => d._id.toString()),
            userId.toString(),
            UserDocumentType.POLICY
          );
        }
      }

      // ── SOCKET & PUSH: notify recipients about the update ─────────────────
      const updatedDoc = updated ?? existing;
      const effectiveRoleCodes = (updateData.roleCodes ?? existing.roleCodes ?? []) as string[];
      const effectiveRoleIds = (updateData.roleIds ?? existing.roleIds ?? []) as Types.ObjectId[];
      sendPolicyNotifications({
        policy: {
          _id: updatedDoc._id,
          targetType: updateData.targetType ?? Number(existing.targetType),
          roleCodes: effectiveRoleCodes,
          roleIds: effectiveRoleIds,
          companyId,
          createdByType: userType,
          title: { en: (updateData.title?.en ?? existing.title?.en ?? "") },
        },
        previousPolicy: {
          targetType: Number(existing.targetType),
          roleCodes: (existing.roleCodes ?? []) as string[],
          roleIds: (existing.roleIds ?? []) as Types.ObjectId[],
          companyId: existing.companyId ?? companyId,
          createdByType: existing.createdByType ?? userType,
        },
        senderId: userId,
        senderType: userType,
        action: "updated",
        policyPayload: updatedDoc,
      }).catch((err) => console.error("Policy update socket error:", err));

      return await prepareSuccessResponse(StatusCodes.OK, req, res, "policy.Policy_updated");
    }
    if (policyTemplateId) {

      const duplicateFilter: any = {
        isDeleted: 0,
        policyTemplate: policyTemplateId,
        targetType,
      };

      // Company wise validation
      if (userType === UserType.COMPANY) {
        duplicateFilter.companyId = companyId;
      }

      // Ignore current record while update
      if (_id) {
        duplicateFilter._id = { $ne: new Types.ObjectId(_id) };
      }

      // Company Role
      if (targetType === UserType.COMPANY) {
        duplicateFilter.roleCodes = { $in: resolvedRoleCodes };
      }

      const existing = await Policy.find(duplicateFilter)
        .select("roleCodes")
        .lean();

      if (existing.length > 0) {

        // Company Role
        if (targetType === UserType.COMPANY) {

          const assignedRoles = [
            ...new Set(existing.flatMap(x => x.roleCodes || []))
          ];

          const duplicateRoles = resolvedRoleCodes.filter(r =>
            assignedRoles.includes(r)
          );

          if (duplicateRoles.length) {
            return throwError(
              `This policy is already assigned to role(s): ${duplicateRoles.join(", ")}`,
              StatusCodes.BAD_REQUEST
            );
          }

        } else {

          // Site / Guard / Patrolling / Maintenance etc.
          return throwError(
            "This policy is already assigned.",
            StatusCodes.BAD_REQUEST
          );
        }
      }
    }
    // ── CREATE ─────────────────────────────────────────────────────────────
    const created = await Policy.create({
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
      policyTemplate: policyTemplateId,
      targetType,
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
        UserDocumentType.POLICY,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        new Types.ObjectId(created._id.toString())
      );
    }

    // ── SEND NOTIFICATIONS ──────────────────────────────────────────────────
    sendPolicyNotifications({
      policy: {
        _id: created._id,
        targetType,
        roleCodes: resolvedRoleCodes,
        roleIds: resolvedRoleIds,
        companyId: companyId,
        createdByType: userType,
        title: { en: title.en?.trim() ?? "" },
      },
      senderId: userId,
      senderType: userType,
      action: "created",
      policyPayload: created,
    }).catch((err) => console.error("Policy notification error:", err));

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "policy.Policy_created");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// ─── List Policies ────────────────────────────────────────────────────────────

export const getPolicyList = async (req: Request, res: Response) => {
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
        [UserType.SUB_ADMIN]: ["admin_policy_List"],
        [UserType.SUPERVISOR]: ["policy_List"],
      });
    }

    const loginUser: any = await User.findById(userId).select("companyId roleId").lean();
    if (!loginUser) {
      return prepareErrorResponse(req, res, "User not found", StatusCodes.NOT_FOUND);
    }

    let policyRoleIds: Types.ObjectId[] = [];
    let policyRoleCode: string | null = null;

    if (loginUser.roleId) {
      const role = await Role.findById(loginUser.roleId).select("roleName roleCode").lean();
      policyRoleIds.push(loginUser.roleId as Types.ObjectId);
      const resolvedCode: string | null = role?.roleCode?.trim() || null;
      if (resolvedCode) {
        policyRoleCode = resolvedCode;
        const roleTemplate = await RoleTemplate.findOne({ roleCode: resolvedCode }).select("_id").lean();
        if (roleTemplate?._id) policyRoleIds.push(roleTemplate._id as Types.ObjectId);
      }
    }

    if (!policyRoleCode) {
      const userTypeKey = UserType[userType] as string | undefined;
      if (userTypeKey) {
        policyRoleCode = userTypeKey;
        if (policyRoleIds.length === 0) {
          const roleTemplate = await RoleTemplate.findOne({
            roleCode: { $regex: new RegExp(`^${userTypeKey}$`, "i") },
            isDeleted: 0,
          }).select("_id").lean();
          if (roleTemplate?._id) policyRoleIds.push(roleTemplate._id as Types.ObjectId);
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
        query.createdByType = { $in: [UserType.ADMIN, UserType.SUB_ADMIN] };
        query.targetType = UserType.COMPANY;
        query.companyId = null;
        query.$or = [{ roleCodes: "all" }];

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
        query._id = null; // Admins do not have assigned policies

      } else {
        query.targetType = UserType.COMPANY;
        const roleMatchConditions: any[] = [{ roleCodes: "all" }];
        if (policyRoleIds.length > 0) roleMatchConditions.push({ roleIds: { $in: policyRoleIds } });
        if (policyRoleCode) roleMatchConditions.push({ roleCodes: { $elemMatch: { $regex: new RegExp(`^${policyRoleCode}$`, "i") } } });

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

    const total = await Policy.countDocuments(finalQuery);

    let policyList = await Policy.find(finalQuery)
      .populate({ path: "createdBy", select: "name email profileImage userType" })
      .populate({ path: "companyId", select: "companyName logo appName" })
      .populate({ path: "policyTemplate", select: "title" })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    // Get all unique role codes from policies
    const allRoleCodes = [
      ...new Set(
        policyList.flatMap((item: any) => item.roleCodes || [])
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

    policyList = policyList.map((item: any) => ({
      ...item,
      roleCodes:
        item.targetType === UserType.GUARD ||
          item.targetType === UserType.SITES
          ? []
          : (item.roleCodes || []).map(
            (code: string) => roleCodeMap[code] || code
          ),
    }));


    // Fetch documents for all policies in one query
    const policyIds = policyList.map((n: any) => n._id);
    console.log("policyIds", policyIds);

    const allDocs = await PolicyDocumentModel.find({
      policy: { $in: policyIds },
      type: UserDocumentType.POLICY,
      isDeleted: 0,
    }).lean();

    const docsByPolicyId = allDocs.reduce((acc: any, doc: any) => {
      const key = doc.policy.toString();
      if (!acc[key]) acc[key] = [];
      acc[key].push(doc);
      return acc;
    }, {});

    policyList = policyList.map((item: any) => {
      console.log("item", item);

      return {
        ...item,
      };
    });

    const meta = {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page < Math.ceil(total / limit),
      hasPreviousPage: page > 1,
    };

    return preparePaginationResponse(StatusCodes.OK, req, res, policyList, meta);
  } catch (error: any) {
    return prepareErrorResponse(req, res, error.message, StatusCodes.INTERNAL_SERVER_ERROR);
  }
};

// ─── Delete Policy ────────────────────────────────────────────────────────────

export const deletePolicy = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;
    const policyId = req.query.policyId as string;

    if (!policyId || !Types.ObjectId.isValid(policyId)) {
      return throwError("policy.Invalid_policy_id", StatusCodes.BAD_REQUEST);
    }

    const query: Record<string, any> = { _id: policyId, isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      query.companyId = new Types.ObjectId(userId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const policyItem = await Policy.findOne(query);
    if (!policyItem) {
      return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);
    }

    policyItem.isDeleted = 1;
    await policyItem.save();

    // Soft-delete all linked documents
    const linkedDocs = await PolicyDocumentModel.find({
      policy: policyItem._id,
      type: UserDocumentType.POLICY,
      isDeleted: 0,
    }).select("_id").lean();

    if (linkedDocs.length > 0) {
      await uploadHelper.removeDocuments(
        linkedDocs.map((d: any) => d._id.toString()),
        userId.toString(),
        UserDocumentType.POLICY
      );
    }

    // ── SOCKET: notify recipients about deletion ───────────────────────────
    sendPolicyNotifications({
      policy: {
        _id: policyItem._id,
        targetType: Number(policyItem.targetType),
        roleCodes: (policyItem.roleCodes as string[]) ?? [],
        roleIds: (policyItem.roleIds as Types.ObjectId[]) ?? [],
        companyId: policyItem.companyId ? new Types.ObjectId(policyItem.companyId.toString()) : null,
        createdByType: userType,
        title: { en: (policyItem.title as any)?.en ?? "" },
      },
      senderId: userId,
      senderType: userType,
      action: "deleted",
      policyPayload: { _id: policyItem._id },
    }).catch((err) => console.error("Policy delete socket error:", err));

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "policy.Policy_deleted");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

// ─── Toggle Policy Status ─────────────────────────────────────────────────────

export const togglePolicyStatus = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const userId = user._id;
    const userType = user.userType;
    const policyId = req.query.policyId as string;
    const companyId = getCompanyId(req);

    if (!policyId || !Types.ObjectId.isValid(policyId)) {
      return throwError("policy.Invalid_policy_id", StatusCodes.BAD_REQUEST);
    }

    const query: Record<string, any> = { _id: policyId, isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      query.companyId = new Types.ObjectId(userId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const policyItem = await Policy.findOne(query);
    if (!policyItem) {
      return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);
    }

    policyItem.status = policyItem.status === 1 ? 2 : 1;
    await policyItem.save();

    const message =
      policyItem.status === 1 ? "policy.Policy_activated" : "policy.Policy_deactivated";

    // ── SOCKET: notify recipients about status change ──────────────────────
    sendPolicyNotifications({
      policy: {
        _id: policyItem._id,
        targetType: Number(policyItem.targetType),
        roleCodes: (policyItem.roleCodes as string[]) ?? [],
        roleIds: (policyItem.roleIds as Types.ObjectId[]) ?? [],
        companyId: policyItem.companyId ? new Types.ObjectId(policyItem.companyId.toString()) : null,
        createdByType: userType,
        title: { en: (policyItem.title as any)?.en ?? "" },
      },
      senderId: userId,
      senderType: userType,
      action: "statusChanged",
      policyPayload: { _id: policyItem._id, status: policyItem.status },
    }).catch((err) => console.error("Policy status socket error:", err));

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
  addOrUpdatePolicy,
  getPolicyList,
  deletePolicy,
  togglePolicyStatus,
};
