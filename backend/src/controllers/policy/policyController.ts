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

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function resolveRoleIdsFromRoleCodes(
  roleCodes: string[],
  createdByType: number,
  companyId: string | null
): Promise<Types.ObjectId[]> {
  if (!roleCodes?.length) return [];

  // "all" → broadcast, no role IDs to store
  if (roleCodes.length === 1 && roleCodes[0].toLowerCase() === "all") return [];

  const isCompanyBased = [UserType.COMPANY, UserType.COMPANY_ROLE].includes(createdByType);
  let roles;

  if (isCompanyBased && companyId) {
    // Company roles are matched by template code or the company's own role name.
    roles = await Role.find({
      isDeleted: 0,
      userId: new Types.ObjectId(companyId),
      $or: [{ roleCode: { $in: roleCodes } }, { roleName: { $in: roleCodes } }],
    }).select("_id");
  } else {
    // Admin / SubAdmin → lookup global RoleTemplate
    roles = await RoleTemplate.find({
      isDeleted: 0,
      status: 1,
      roleCode: { $in: roleCodes },
    }).select("_id");
  }

  return roles.map((role) => new Types.ObjectId(role._id.toString()));
}

const getLanguageData = (value: any) => ({
  en: value?.en?.trim() ?? "",
  hi: value?.hi?.trim() ?? "",
  ar: value?.ar?.trim() ?? "",
  ur: value?.ur?.trim() ?? "",
});

// ─── Add / Edit Policy ────────────────────────────────────────────────────────

export const addOrUpdatePolicy = async (req: Request, res: Response) => {
  try {
    const user = req.user as UserPayload;
    const { _id: userId, userType } = user;
    const { _id, title, description, policyTemplate } = req.body;

    // The route lets in either key, so check the one this request needs: editing needs the edit
    // key and adding the add key, the same as the buttons in the apps and portals.
    await checkUserPermission(
      userId.toString(),
      userType,
      _id
        ? { [UserType.SUB_ADMIN]: ["admin_edit_policy"], [UserType.COMPANY_ROLE]: ["edit_policy"] }
        : { [UserType.SUB_ADMIN]: ["admin_add_policy"], [UserType.COMPANY_ROLE]: ["add_policy"] }
    );

    // Accept both "document" and "documents" keys from frontend
    const rawDoc = req.body.document ?? req.body.documents;

    const normalizedDocs = Array.isArray(rawDoc)
      ? rawDoc.map((doc: any) => ({ ...doc, path: doc.fileUrl || "" }))
      : [];

    // Validate all 4 languages
    const langs = ["en", "hi", "ar", "ur"] as const;
    for (const lang of langs) {
      if (!title?.[lang]?.trim()) return throwError(`policy.Title_${lang}_required`, StatusCodes.BAD_REQUEST);
      if (!description?.[lang]?.trim()) return throwError(`policy.Description_${lang}_required`, StatusCodes.BAD_REQUEST);
    }

    // Resolve policyTemplate ObjectId
    let policyTemplateId: Types.ObjectId | null = null;
    if (policyTemplate) {
      if (Types.ObjectId.isValid(policyTemplate)) {
        policyTemplateId = new Types.ObjectId(policyTemplate);
      } else {
        const tpl = await PolicyTemplate.findOne({ policyCode: policyTemplate, isDeleted: 0 }).select("_id");
        if (tpl) policyTemplateId = new Types.ObjectId(tpl._id.toString());
      }
    }

    const targetType = Number(req.body.targetType);
    const isAdminCreator = [UserType.ADMIN, UserType.SUB_ADMIN].includes(userType);
    const targetOwner = isAdminCreator && [true, 1, "1", "true"].includes(req.body.targetOwner);

    const roleCodes: string[] = Array.isArray(req.body.roleCodes)
      ? req.body.roleCodes
      : Array.isArray(req.body.roleCode)
        ? req.body.roleCode
        : [];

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
        return throwError("policy.Invalid_policy_id", StatusCodes.BAD_REQUEST);
      }

      const query: Record<string, any> = { _id, isDeleted: 0 };
      // Scope to company for COMPANY and SUPERVISOR creators
      if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
        query.companyId = companyId;
      }

      const existing = await Policy.findOne(query);
      if (!existing) return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);

      const updateData: Record<string, any> = {};
      if (title) updateData.title = getLanguageData(title);
      if (description) updateData.description = getLanguageData(description);
      if (policyTemplate !== undefined) updateData.policyTemplate = policyTemplateId;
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

      const updated = await Policy.findByIdAndUpdate(_id, { $set: updateData }, { new: true });

      // ── Sync Documents ─────────────────────────────────────────────────
      const existingDocs = await PolicyDocumentModel.find({
        policy: new Types.ObjectId(_id),
        type: UserDocumentType.POLICY,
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
        } else if (existingDocs.length > 0) {
          // Empty array sent → remove all existing docs
          await uploadHelper.removeDocuments(
            existingDocs.map((d) => d._id.toString()),
            userId.toString(),
            UserDocumentType.POLICY
          );
        }
      }

      // ── SOCKET & PUSH ──────────────────────────────────────────────────
      const updatedDoc = updated ?? existing;
      // sendPolicyNotifications({
      //   policy: {
      //     _id: updatedDoc._id,
      //     targetType: updateData.targetType ?? Number(existing.targetType),
      //     targetOwner: updateData.targetOwner ?? existing.targetOwner ?? false,
      //     roleCodes: updateData.roleCodes ?? existing.roleCodes ?? [],
      //     roleIds: updateData.roleIds ?? existing.roleIds ?? [],
      //     companyId,
      //     createdByType: userType,
      //     title: { en: updateData.title?.en ?? (existing.title as any)?.en ?? "" },
      //   },
      //   previousPolicy: {
      //     targetType: Number(existing.targetType),
      //     targetOwner: Boolean((existing as any).targetOwner),
      //     roleCodes: existing.roleCodes ?? [],
      //     roleIds: existing.roleIds ?? [],
      //     companyId: existing.companyId ?? companyId,
      //     createdByType: existing.createdByType ?? userType,
      //   },
      //   senderId: userId,
      //   senderType: userType,
      //   action: "updated",
      //   policyPayload: updatedDoc,
      // }).catch((err) => console.error("Policy update socket error:", err));

      return await prepareSuccessResponse(StatusCodes.OK, req, res, "policy.Policy_updated");
    }

    // ── Duplicate policyTemplate check (CREATE only) ───────────────────────
    if (policyTemplateId) {
      const duplicateFilter: any = {
        isDeleted: 0,
        policyTemplate: policyTemplateId,
        targetType,
      };

      if (userType === UserType.COMPANY) {
        duplicateFilter.companyId = companyId;
      }

      const existing = await Policy.find(duplicateFilter).select("roleCodes targetOwner").lean();

      if (existing.length > 0) {
        if (targetType === UserType.COMPANY) {
          const assignedRoles = [...new Set(existing.flatMap((x) => x.roleCodes || []))];
          
          // Check if "all" is already assigned to any policy for this template
          const hasAllAssigned = assignedRoles.map((r) => r.toLowerCase()).includes("all");
          if (hasAllAssigned) {
            return throwError(
              "This policy is already assigned to ALL roles.",
              StatusCodes.BAD_REQUEST
            );
          }

          // Check if user is now trying to assign "all" when other roles already have this policy
          const isAssigningAll = resolvedRoleCodes.map((r) => r.toLowerCase()).includes("all");
          if (isAssigningAll && assignedRoles.length > 0) {
            return throwError(
              "This policy is already assigned to specific roles. Please remove them before assigning to ALL roles.",
              StatusCodes.BAD_REQUEST
            );
          }

          const duplicateRoles = resolvedRoleCodes.filter((r) => assignedRoles.includes(r));
          if (duplicateRoles.length) {
            return throwError(
              `This policy is already assigned to role(s): ${duplicateRoles.join(", ")}`,
              StatusCodes.BAD_REQUEST
            );
          }
          if (targetOwner) {
            const ownerExists = existing.some((x: any) => x.targetOwner === true);
            if (ownerExists) {
              return throwError(
                "This policy is already assigned to Company Owner.",
                StatusCodes.BAD_REQUEST
              );
            }
          }
        } else {
          return throwError("This policy is already assigned.", StatusCodes.BAD_REQUEST);
        }
      }
    }

    // ── CREATE ─────────────────────────────────────────────────────────────
    const created = await Policy.create({
      title: getLanguageData(title),
      description: getLanguageData(description),
      policyTemplate: policyTemplateId,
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
    // sendPolicyNotifications({
    //   policy: {
    //     _id: created._id,
    //     targetType,
    //     roleCodes: resolvedRoleCodes,
    //     roleIds: resolvedRoleIds,
    //     companyId: companyId,
    //     createdByType: userType,
    //     title: { en: title.en?.trim() ?? "" },
    //   },
    //   senderId: userId,
    //   senderType: userType,
    //   action: "created",
    //   policyPayload: created,
    // }).catch((err) => console.error("Policy notification error:", err));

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
    // created | assigned. Any other value is read as "assigned", so it can never list hidden policies.
    const type = ((req.query.type as string) || "created") === "created" ? "created" : "assigned";
    const skip = (page - 1) * limit;
    const statusFilter = status === "all" ? null : status;

    // The full list (hidden policies included) is for the people who manage policies. Site
    // management, site supervisors and employees only get the active ones sent to them.
    if (
      type === "created" &&
      ![UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)
    ) {
      return throwError("permission.module_access_denied", StatusCodes.NOT_ACCEPTABLE);
    }

    // ── Parallel: permission check (created only) + user fetch ─────────────
    const [_, loginUser]: any = await Promise.all([
      type === "created"
        ? checkUserPermission(userId.toString(), userType, {
          [UserType.SUB_ADMIN]: ["admin_policy_List"],
          [UserType.COMPANY_ROLE]: ["policy_List"],
        })
        : Promise.resolve(),
      User.findById(userId).select("companyId roleId").lean(),
    ]);

    if (!loginUser) {
      return prepareErrorResponse(req, res, "User not found", StatusCodes.NOT_FOUND);
    }

    // ── Resolve role info (only needed for assigned list) ──────────────────
    let policyRoleIds: Types.ObjectId[] = [];
    let policyRoleCode: string | null = null;

    if (type !== "created") {
      if (loginUser.roleId) {
        const role = await Role.findById(loginUser.roleId).select("roleCode").lean();
        // Push the company Role _id itself for roleIds matching
        policyRoleIds.push(loginUser.roleId as Types.ObjectId);

        const resolvedCode: string | null = role?.roleCode?.trim() || null;
        if (resolvedCode) {
          policyRoleCode = resolvedCode;
          // Also push matching RoleTemplate _id for cross-reference matching
          const roleTemplate = await RoleTemplate.findOne({ roleCode: resolvedCode })
            .select("_id")
            .lean();
          if (roleTemplate?._id) policyRoleIds.push(roleTemplate._id as Types.ObjectId);
        }
      }

      // Fallback: derive roleCode from UserType enum key name (e.g. 4 → "SUPERVISOR")
      if (!policyRoleCode) {
        const userTypeKey = UserType[userType] as string | undefined;
        if (userTypeKey) {
          policyRoleCode = userTypeKey;
          if (policyRoleIds.length === 0) {
            const roleTemplate = await RoleTemplate.findOne({
              roleCode: { $regex: new RegExp(`^${userTypeKey}$`, "i") },
              isDeleted: 0,
            })
              .select("_id")
              .lean();
            if (roleTemplate?._id) policyRoleIds.push(roleTemplate._id as Types.ObjectId);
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
        query.companyId = loginUser.companyId ?? null;
      }
    }

    // ── ASSIGNED LIST ───────────────────────────────────────────────────────
    else {
      if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
        // Admins have no assigned policies
        query._id = null;

      } else if (userType === UserType.COMPANY) {
        // Company Owner — only policies explicitly targeted to company owners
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
        if (policyRoleIds.length > 0) roleMatchConditions.push({ roleIds: { $in: policyRoleIds } });
        if (policyRoleCode) roleMatchConditions.push({ roleCodes: { $elemMatch: { $regex: new RegExp(`^${policyRoleCode}$`, "i") } } });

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
    let [total, policyList]: any = await Promise.all([
      Policy.countDocuments(finalQuery),
      Policy.find(finalQuery)
        .populate({ path: "createdBy", select: "name email profileImage userType" })
        .populate({ path: "companyId", select: "companyName logo appName" })
        .populate({ path: "policyTemplate", select: "title" })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    // ── Batch: roleCodes → defaultName map ────────────────────────────────
    const allRoleCodes = [
      ...new Set(policyList.flatMap((item: any) => item.roleCodes || [])),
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
    const policyIds = policyList.map((n: any) => n._id);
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

    // ── Single-pass map: attach docs + resolve roleCode names ──────────────
    policyList = policyList.map((item: any) => ({
      ...item,
      document: docsByPolicyId[item._id.toString()] || [],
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

    return preparePaginationResponse(StatusCodes.OK, req, res, policyList, meta);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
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
    } else if (userType === UserType.COMPANY_ROLE) {
      const companyId = await getCompanyId(req);
      query.companyId = new Types.ObjectId(companyId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const policyItem = await Policy.findOne(query);
    if (!policyItem) return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);

    policyItem.isDeleted = 1;
    await policyItem.save();

    // Soft-delete all linked documents
    const linkedDocs = await PolicyDocumentModel.find({
      policy: policyItem._id,
      type: UserDocumentType.POLICY,
      isDeleted: 0,
    })
      .select("_id")
      .lean();

    if (linkedDocs.length > 0) {
      await uploadHelper.removeDocuments(
        linkedDocs.map((d: any) => d._id.toString()),
        userId.toString(),
        UserDocumentType.POLICY
      );
    }

    // sendPolicyNotifications({
    //   policy: {
    //     _id: policyItem._id,
    //     targetType: Number(policyItem.targetType),
    //     targetOwner: Boolean((policyItem as any).targetOwner),
    //     roleCodes: (policyItem.roleCodes as string[]) ?? [],
    //     roleIds: (policyItem.roleIds as Types.ObjectId[]) ?? [],
    //     companyId: policyItem.companyId ? new Types.ObjectId(policyItem.companyId.toString()) : null,
    //     createdByType: userType,
    //     title: { en: (policyItem.title as any)?.en ?? "" },
    //   },
    //   senderId: userId,
    //   senderType: userType,
    //   action: "deleted",
    //   policyPayload: { _id: policyItem._id },
    // }).catch((err) => console.error("Policy delete socket error:", err));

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

    if (!policyId || !Types.ObjectId.isValid(policyId)) {
      return throwError("policy.Invalid_policy_id", StatusCodes.BAD_REQUEST);
    }

    const query: Record<string, any> = { _id: policyId, isDeleted: 0 };
    if (userType === UserType.COMPANY) {
      query.companyId = new Types.ObjectId(userId.toString());
    } else if (userType === UserType.COMPANY_ROLE) {
      const companyId = await getCompanyId(req);
      query.companyId = new Types.ObjectId(companyId.toString());
    } else if (![UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      query.createdBy = new Types.ObjectId(userId.toString());
    }

    const policyItem = await Policy.findOne(query);
    if (!policyItem) return throwError("policy.Policy_not_found", StatusCodes.NOT_FOUND);

    policyItem.status = policyItem.status === 1 ? 2 : 1;
    await policyItem.save();

    const message = policyItem.status === 1 ? "policy.Policy_activated" : "policy.Policy_deactivated";

    // sendPolicyNotifications({
    //   policy: {
    //     _id: policyItem._id,
    //     targetType: Number(policyItem.targetType),
    //     targetOwner: Boolean((policyItem as any).targetOwner),
    //     roleCodes: (policyItem.roleCodes as string[]) ?? [],
    //     roleIds: (policyItem.roleIds as Types.ObjectId[]) ?? [],
    //     companyId: policyItem.companyId ? new Types.ObjectId(policyItem.companyId.toString()) : null,
    //     createdByType: userType,
    //     title: { en: (policyItem.title as any)?.en ?? "" },
    //   },
    //   senderId: userId,
    //   senderType: userType,
    //   action: "statusChanged",
    //   policyPayload: { _id: policyItem._id, status: policyItem.status },
    // }).catch((err) => console.error("Policy status socket error:", err));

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
