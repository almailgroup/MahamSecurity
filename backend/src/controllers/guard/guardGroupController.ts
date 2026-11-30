import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import { ensureGuardGroupNameKeys, GuardGroup } from "../../models/guardGroupModel";
import { ensureGuardGroupMemberIndexes, GuardGroupMember } from "../../models/guardGroupMemberModel";
import { AttendanceGraceConfig } from "../../models/attendanceGraceConfigModel";
import { User } from "../../models/userModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId } from "../../utils/helper/userHelper";
import { GraceScopeType, UserType } from "../../utils/enum";
import { invalidateCompanyGraceCache } from "../../services/graceConfigCacheService";

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function groupNameKey(name: string) {
  return name.trim().toLowerCase();
}

async function sendMembershipConflicts(
  req: Request,
  res: Response,
  companyId: Types.ObjectId,
  error: any
) {
  const duplicateGuardId = error?.keyValue?.guardIds;
  if (error?.code !== 11000 || !error?.keyPattern?.guardIds || !duplicateGuardId) {
    return false;
  }

  const guardObjectId = new Types.ObjectId(String(duplicateGuardId));
  const [membership, guard] = await Promise.all([
    GuardGroupMember.findOne({
      companyId,
      guardIds: guardObjectId,
      isDeleted: false,
    }).populate("guardGroupId", "name"),
    User.findById(guardObjectId).select("name"),
  ]);

  const groupName =
    (membership?.guardGroupId as any)?.name || req.t("guard_group.another_group");
  const conflicts = [
    {
      guardId: String(duplicateGuardId),
      guardName: guard?.name || String(duplicateGuardId),
      groupName,
    },
  ];

  res.status(StatusCodes.UNPROCESSABLE_ENTITY).send({
    error: req.t("guard_group.guards_already_in_group", { groupName }),
    conflicts,
  });
  return true;
}

function normalizeGroupAssigneeUserType(raw?: unknown): number {
  const n = Number(raw);
  if (n === UserType.SITE_SUPERVISOR) return UserType.SITE_SUPERVISOR;
  return UserType.GUARD;
}

async function getGuardGroups(req: Request, res: Response) {
  try {
    await ensureGuardGroupNameKeys();
    const companyId = await getCompanyId(req);
    const { search, page = 1, limit = 10 } = req.query;
    const assigneeUserType = normalizeGroupAssigneeUserType(req.query.assigneeUserType);

    const companyObjectId = new Types.ObjectId(String(companyId));
    const filter: any = {
      companyId: companyObjectId,
      assigneeUserType,
      isDeleted: false,
    };

    if (search && typeof search === "string" && search.trim()) {
      filter.name = { $regex: escapeRegex(search.trim()), $options: "i" };
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [groups, total] = await Promise.all([
      GuardGroup.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      GuardGroup.countDocuments(filter),
    ]);

    // Attach member count and grace config for each group
    const groupIds = groups.map((g) => g._id);

    const [memberships, graceConfigs] = await Promise.all([
      GuardGroupMember.find({
        companyId: companyObjectId,
        guardGroupId: { $in: groupIds },
        isDeleted: false,
      }).lean(),
      AttendanceGraceConfig.find({
        companyId: companyObjectId,
        guardGroupId: { $in: groupIds },
        scopeType: GraceScopeType.GROUP,
        isDeleted: false,
      }).lean(),
    ]);

    const membershipMap = new Map<string, string[]>();
    memberships.forEach((m) => {
      membershipMap.set(
        m.guardGroupId.toString(),
        (m.guardIds || []).map((guardId) => guardId.toString())
      );
    });

    const graceConfigMap = new Map<string, any>();
    graceConfigs.forEach((c) => {
      if (c.guardGroupId) {
        graceConfigMap.set(c.guardGroupId.toString(), c);
      }
    });

    const enriched = groups.map((g) => {
      const gIdStr = g._id.toString();
      return {
        ...g,
        memberCount: membershipMap.get(gIdStr)?.length || 0,
        guardIds: membershipMap.get(gIdStr) || [],
        graceConfig: graceConfigMap.get(gIdStr) || null,
      };
    });

    return preparePaginationResponse(
      StatusCodes.OK,
      req,
      res,
      enriched,
      {
        page: pageNum,
        perPage: limitNum,
        total,
      }
    );
  } catch (error: any) {
    console.error("Error getting guard groups:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function getGroupAssignments(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const memberships = await GuardGroupMember.find({
      companyId: new Types.ObjectId(String(companyId)),
      isDeleted: false,
    })
      .populate("guardGroupId", "name isDeleted")
      .lean();

    const assignments: { guardId: string; groupId: string; groupName: string }[] = [];
    memberships.forEach((membership) => {
      const group = membership.guardGroupId as any;
      if (!group || group.isDeleted || !group._id) return;
      (membership.guardIds || []).forEach((guardId) => {
        assignments.push({
          guardId: guardId.toString(),
          groupId: group._id.toString(),
          groupName: group.name || "",
        });
      });
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard_group.assignments_retrieved",
      assignments
    );
  } catch (error: any) {
    console.error("Error getting guard group assignments:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function createGuardGroup(req: Request, res: Response) {
  let createdGroupId: Types.ObjectId | null = null;
  try {
    await Promise.all([ensureGuardGroupNameKeys(), ensureGuardGroupMemberIndexes()]);
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const { name, description, assigneeUserType: bodyAssigneeUserType } = req.body;
    const assigneeUserType = normalizeGroupAssigneeUserType(bodyAssigneeUserType);

    const companyObjectId = new Types.ObjectId(String(companyId));
    const nameKey = groupNameKey(name);

    const existing = await GuardGroup.findOne({
      companyId: companyObjectId,
      assigneeUserType,
      nameKey,
      isDeleted: false,
    });
    if (existing) {
      return prepareErrorResponse(
        req,
        res,
        "guard_group.name_exists",
        StatusCodes.CONFLICT
      );
    }

    const group = await GuardGroup.create({
      companyId: companyObjectId,
      assigneeUserType,
      name: name.trim(),
      nameKey,
      description: description?.trim() || "",
      createdBy: userId ? new Types.ObjectId(String(userId)) : null,
      updatedBy: userId ? new Types.ObjectId(String(userId)) : null,
      isDeleted: false,
    });
    createdGroupId = group._id;

    // Initialize 1 member document for this group
    await GuardGroupMember.create({
      companyId: companyObjectId,
      guardGroupId: group._id,
      guardIds: [],
      createdBy: userId ? new Types.ObjectId(String(userId)) : null,
      updatedBy: userId ? new Types.ObjectId(String(userId)) : null,
      isDeleted: false,
    });

    return prepareSuccessResponse(
      StatusCodes.CREATED,
      req,
      res,
      "guard_group.created",
      group
    );
  } catch (error: any) {
    console.error("Error creating guard group:", error);
    const duplicateName = error?.code === 11000 && Boolean(error?.keyPattern?.nameKey);
    if (createdGroupId && !duplicateName) {
      await GuardGroup.deleteOne({ _id: createdGroupId });
      await GuardGroupMember.deleteOne({ guardGroupId: createdGroupId });
    }
    if (duplicateName) {
      return prepareErrorResponse(req, res, "guard_group.name_exists", StatusCodes.CONFLICT);
    }
    if (error?.memberIndexSetupFailed) {
      return res.status(StatusCodes.INTERNAL_SERVER_ERROR).send({
        error: error.message || req.t("error.internal_server_error"),
      });
    }
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function getGuardGroupById(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return prepareErrorResponse(req, res, "guard_group.invalid_group_id", StatusCodes.BAD_REQUEST);
    }

    const companyObjectId = new Types.ObjectId(String(companyId));
    const group = await GuardGroup.findOne({
      _id: new Types.ObjectId(id),
      companyId: companyObjectId,
      isDeleted: false,
    }).lean();

    if (!group) {
      return prepareErrorResponse(req, res, "guard_group.not_found", StatusCodes.NOT_FOUND);
    }

    const [membershipDoc, graceConfig] = await Promise.all([
      GuardGroupMember.findOne({
        companyId: companyObjectId,
        guardGroupId: group._id,
        isDeleted: false,
      })
        .populate("guardIds", "name email mobile avatar guardNumber")
        .lean(),
      AttendanceGraceConfig.findOne({
        companyId: companyObjectId,
        guardGroupId: group._id,
        scopeType: GraceScopeType.GROUP,
        isDeleted: false,
      }).lean(),
    ]);

    const result = {
      ...group,
      members: membershipDoc?.guardIds || [],
      memberCount: membershipDoc?.guardIds?.length || 0,
      graceConfig: graceConfig || null,
    };

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard_group.details_retrieved",
      result
    );
  } catch (error: any) {
    console.error("Error getting guard group details:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function updateGuardGroup(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const id = String(req.params.id);
    const { name, description } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      return prepareErrorResponse(req, res, "guard_group.invalid_group_id", StatusCodes.BAD_REQUEST);
    }

    const companyObjectId = new Types.ObjectId(String(companyId));
    const group = await GuardGroup.findOne({
      _id: new Types.ObjectId(id),
      companyId: companyObjectId,
      isDeleted: false,
    });

    if (!group) {
      return prepareErrorResponse(req, res, "guard_group.not_found", StatusCodes.NOT_FOUND);
    }

    if (name && name.trim()) {
      const nameKey = groupNameKey(name);
      const duplicate = await GuardGroup.findOne({
        _id: { $ne: group._id },
        companyId: companyObjectId,
        nameKey,
        isDeleted: false,
      });
      if (duplicate) {
        return prepareErrorResponse(
          req,
          res,
          "guard_group.name_exists_other",
          StatusCodes.CONFLICT
        );
      }
      group.name = name.trim();
      group.nameKey = nameKey;
    }

    if (description !== undefined) {
      group.description = description.trim();
    }
    if (userId) group.updatedBy = new Types.ObjectId(String(userId));

    await group.save();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard_group.updated",
      group
    );
  } catch (error: any) {
    console.error("Error updating guard group:", error);
    if (error?.code === 11000) {
      return prepareErrorResponse(req, res, "guard_group.name_exists_other", StatusCodes.CONFLICT);
    }
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function deleteGuardGroup(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const id = String(req.params.id);

    if (!Types.ObjectId.isValid(id)) {
      return prepareErrorResponse(req, res, "guard_group.invalid_group_id", StatusCodes.BAD_REQUEST);
    }

    const companyObjectId = new Types.ObjectId(String(companyId));
    const group = await GuardGroup.findOne({
      _id: new Types.ObjectId(id),
      companyId: companyObjectId,
      isDeleted: false,
    });

    if (!group) {
      return prepareErrorResponse(req, res, "guard_group.not_found", StatusCodes.NOT_FOUND);
    }

    group.isDeleted = true;
    if (userId) group.updatedBy = new Types.ObjectId(String(userId));
    await group.save();

    // Soft delete membership document and associated grace configs
    await Promise.all([
      GuardGroupMember.updateMany(
        { companyId: companyObjectId, guardGroupId: group._id },
        { $set: { isDeleted: true, updatedBy: userId ? new Types.ObjectId(String(userId)) : null } }
      ),
      AttendanceGraceConfig.updateMany(
        { companyId: companyObjectId, guardGroupId: group._id },
        { $set: { isDeleted: true, updatedBy: userId ? new Types.ObjectId(String(userId)) : null } }
      ),
    ]);

    await invalidateCompanyGraceCache(String(companyId));

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard_group.deleted"
    );
  } catch (error: any) {
    console.error("Error deleting guard group:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function updateGroupMembers(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const id = String(req.params.id);
    const { guardIds = [] } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      return prepareErrorResponse(req, res, "guard_group.invalid_group_id", StatusCodes.BAD_REQUEST);
    }

    const companyObjectId = new Types.ObjectId(String(companyId));
    const targetGroupId = new Types.ObjectId(id);

    const group = await GuardGroup.findOne({
      _id: targetGroupId,
      companyId: companyObjectId,
      isDeleted: false,
    });
    if (!group) {
      return prepareErrorResponse(req, res, "guard_group.not_found", StatusCodes.NOT_FOUND);
    }

    const validGuardObjectIds: Types.ObjectId[] = [];
    const seen = new Set<string>();

    for (const gid of guardIds) {
      if (!Types.ObjectId.isValid(gid)) {
        return prepareErrorResponse(req, res, "guard_group.invalid_guard_id", StatusCodes.BAD_REQUEST);
      }
      const str = String(gid);
      if (!seen.has(str)) {
        seen.add(str);
        validGuardObjectIds.push(new Types.ObjectId(str));
      }
    }

    // Members must match the group track (Employee vs Site Supervisor)
    const memberUserType =
      Number((group as any).assigneeUserType) === UserType.SITE_SUPERVISOR
        ? UserType.SITE_SUPERVISOR
        : UserType.GUARD;

    if (validGuardObjectIds.length > 0) {
      const guardsInCompany = await User.find({
        _id: { $in: validGuardObjectIds },
        companyId: companyObjectId,
        userType: memberUserType,
        isDeleted: 0,
      }).select("_id name");

      if (guardsInCompany.length !== validGuardObjectIds.length) {
        return prepareErrorResponse(
          req,
          res,
          memberUserType === UserType.SITE_SUPERVISOR
            ? "guard_group.site_supervisors_not_in_company"
            : "guard_group.guards_not_in_company",
          StatusCodes.UNPROCESSABLE_ENTITY
        );
      }

      const conflictingMemberships = await GuardGroupMember.find({
        companyId: companyObjectId,
        guardGroupId: { $ne: targetGroupId },
        guardIds: { $in: validGuardObjectIds },
        isDeleted: false,
      }).populate("guardGroupId", "name");

      if (conflictingMemberships.length > 0) {
        const requested = new Set(validGuardObjectIds.map((guardId) => guardId.toString()));
        const nameById = new Map(guardsInCompany.map((guard) => [guard._id.toString(), guard.name]));
        const conflicts: { guardId: string; guardName: string; groupName: string }[] = [];
        const seenGuard = new Set<string>();

        conflictingMemberships.forEach((membership) => {
          const groupName =
            (membership.guardGroupId as any)?.name || req.t("guard_group.another_group");
          (membership.guardIds || []).forEach((memberId) => {
            const guardId = memberId.toString();
            if (!requested.has(guardId) || seenGuard.has(guardId)) return;
            seenGuard.add(guardId);
            conflicts.push({
              guardId,
              guardName: nameById.get(guardId) || guardId,
              groupName,
            });
          });
        });

        return res.status(StatusCodes.UNPROCESSABLE_ENTITY).send({
          error: req.t("guard_group.guards_already_in_group", {
            groupName: conflicts[0]?.groupName || req.t("guard_group.another_group"),
          }),
          conflicts,
        });
      }
    }

    // Save in the group's single membership document
    const updatedMemberDoc = await GuardGroupMember.findOneAndUpdate(
      { companyId: companyObjectId, guardGroupId: targetGroupId, isDeleted: false },
      {
        $set: {
          guardIds: validGuardObjectIds,
          updatedBy: userId ? new Types.ObjectId(String(userId)) : null,
        },
      },
      { upsert: true, new: true }
    ).populate("guardIds", "name email mobile avatar guardNumber");

    await invalidateCompanyGraceCache(String(companyId));

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard_group.members_updated",
      {
        groupId: id,
        members: updatedMemberDoc?.guardIds || [],
        memberCount: updatedMemberDoc?.guardIds?.length || 0,
      }
    );
  } catch (error: any) {
    console.error("Error updating guard group members:", error);
    const companyId = await getCompanyId(req);
    if (await sendMembershipConflicts(req, res, new Types.ObjectId(String(companyId)), error)) {
      return;
    }
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function addGroupMember(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const id = String(req.params.id);
    const { guardId } = req.body;

    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(guardId)) {
      return prepareErrorResponse(req, res, "guard_group.invalid_group_or_guard_id", StatusCodes.BAD_REQUEST);
    }

    const companyObjectId = new Types.ObjectId(String(companyId));
    const targetGroupId = new Types.ObjectId(id);
    const guardObjectId = new Types.ObjectId(guardId);

    const group = await GuardGroup.findOne({
      _id: targetGroupId,
      companyId: companyObjectId,
      isDeleted: false,
    });
    if (!group) return prepareErrorResponse(req, res, "guard_group.not_found", StatusCodes.NOT_FOUND);

    const memberUserType =
      Number((group as any).assigneeUserType) === UserType.SITE_SUPERVISOR
        ? UserType.SITE_SUPERVISOR
        : UserType.GUARD;
    const guard = await User.findOne({
      _id: guardObjectId,
      companyId: companyObjectId,
      userType: memberUserType,
      isDeleted: 0,
    });

    if (!guard) {
      return prepareErrorResponse(
        req,
        res,
        memberUserType === UserType.SITE_SUPERVISOR
          ? "guard_group.site_supervisor_not_in_company"
          : "guard_group.guard_not_in_company",
        StatusCodes.NOT_FOUND
      );
    }

    // Verify guard is not already in another group
    const conflicting = await GuardGroupMember.findOne({
      companyId: companyObjectId,
      guardGroupId: { $ne: targetGroupId },
      guardIds: guardObjectId,
      isDeleted: false,
    }).populate("guardGroupId", "name");

    if (conflicting) {
      const otherGroupName =
        (conflicting.guardGroupId as any)?.name || req.t("guard_group.another_group");
      return prepareErrorResponse(
        req,
        res,
        "guard_group.guard_already_in_group",
        StatusCodes.UNPROCESSABLE_ENTITY,
        { guardName: guard.name, groupName: otherGroupName }
      );
    }

    await GuardGroupMember.findOneAndUpdate(
      { companyId: companyObjectId, guardGroupId: targetGroupId, isDeleted: false },
      {
        $addToSet: { guardIds: guardObjectId },
        $set: { updatedBy: userId ? new Types.ObjectId(String(userId)) : null },
      },
      { upsert: true, new: true }
    );

    await invalidateCompanyGraceCache(String(companyId));

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard_group.member_added",
      { guardId, groupId: id }
    );
  } catch (error: any) {
    console.error("Error adding guard group member:", error);
    const companyId = await getCompanyId(req);
    if (await sendMembershipConflicts(req, res, new Types.ObjectId(String(companyId)), error)) {
      return;
    }
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

async function removeGroupMember(req: Request, res: Response) {
  try {
    const companyId = await getCompanyId(req);
    const userId = req.user?._id;
    const id = String(req.params.id);
    const guardId = String(req.params.guardId);

    if (!Types.ObjectId.isValid(id) || !Types.ObjectId.isValid(guardId)) {
      return prepareErrorResponse(req, res, "guard_group.invalid_group_or_guard_id", StatusCodes.BAD_REQUEST);
    }

    const companyObjectId = new Types.ObjectId(String(companyId));
    const targetGroupId = new Types.ObjectId(id);
    const guardObjectId = new Types.ObjectId(guardId);

    await GuardGroupMember.findOneAndUpdate(
      { companyId: companyObjectId, guardGroupId: targetGroupId, isDeleted: false },
      {
        $pull: { guardIds: guardObjectId },
        $set: { updatedBy: userId ? new Types.ObjectId(String(userId)) : null },
      }
    );

    await invalidateCompanyGraceCache(String(companyId));

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard_group.member_removed",
      { guardId, groupId: id }
    );
  } catch (error: any) {
    console.error("Error removing guard group member:", error);
    return prepareErrorResponse(req, res, "error.internal_server_error", StatusCodes.INTERNAL_SERVER_ERROR);
  }
}

export default {
  getGuardGroups,
  getGroupAssignments,
  createGuardGroup,
  getGuardGroupById,
  updateGuardGroup,
  deleteGuardGroup,
  updateGroupMembers,
  addGroupMember,
  removeGroupMember,
};
