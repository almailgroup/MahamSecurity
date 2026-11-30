import mongoose, { PipelineStage } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Role } from "../../models/roleModel";
import { User } from "../../models/userModel";
import { Permission } from "../../models/permissionModel";
import { throwError } from "../handler/errorHandler";
import {
    ComplainAssignType,
    ComplainHistoryAction,
    ComplainReviewStatus,
    ComplainStatus,
    ComplainType,
    UserType,
    isSiteSideComplainType,
} from "../enum";
import type { ComplainAuditUserRef } from "./complainHistoryHelper";
import { addComplainAuditLog } from "./complainHistoryHelper";
import { getActiveSiteForGuard, getCeoRoleUsers, checkIfRoleIsCeo } from "./supportTicketHelper";

export const REQUIRED_COMPLAIN_PERMISSIONS = ["complaint_list", "complaint_reply"];

export const validateCompanyRoleComplainPermission = async (
    roleId: string | mongoose.Types.ObjectId,
    companyId: string
): Promise<boolean> => {
    const requiredPermissions = ["complaint_list", "complaint_reply"];

    const complainPermissions = await Permission.find({
        permissionName: { $in: requiredPermissions },
        isDeleted: 0,
        status: 1,
    }).select("_id");

    if (complainPermissions.length !== requiredPermissions.length) return false;

    const complainPermissionIds = complainPermissions.map(p => p._id.toString());

    const role = await Role.findOne({
        _id: roleId,
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    }).select("permissionIds");

    if (!role) return false;

    const rolePermissionIds = role.permissionIds.map(id => id.toString());

    return complainPermissionIds.every(id => rolePermissionIds.includes(id));
};

export const POST_APPROVAL_COMPLAIN_REVIEW_STATUSES = [
    ComplainReviewStatus.APPROVED,
    ComplainReviewStatus.ESCALATED,
];

export type ComplainAssignmentParams = {
    assignType: number;
    assignToRoleId?: string | null;
    assignToSiteManagementId?: string | null;
    assignToSiteSupervisorId?: string | null;
    assignToUserIds?: string[];
    assignmentNotes?: string | null;
};

const roleHasComplainPermission = (permissionNames: string[]) =>
    REQUIRED_COMPLAIN_PERMISSIONS.every((perm) => permissionNames.includes(perm));

export const getAllCompanyRolesForComplain = async (companyId: string) => {
    const roles = await Role.find({
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    })
        .populate({ path: "permissionIds", select: "permissionName" })
        .select("_id roleName")
        .sort({ roleName: 1 })
        .lean();

    return roles.map((role) => {
        const permissionNames =
            (role.permissionIds as { permissionName?: string }[] | undefined)?.map(
                (p) => p.permissionName
            ) ?? [];

        return {
            _id: role._id.toString(),
            roleName: role.roleName ?? "",
            hasComplainPermission: roleHasComplainPermission(permissionNames),
        };
    });
};

export const getCompanyRolesForComplain = async (companyId: string) => {
    const all = await getAllCompanyRolesForComplain(companyId);
    return all
        .filter((role) => role.hasComplainPermission)
        .map(({ _id, roleName }) => ({ _id, roleName }));
};

/** @deprecated Use getAllCompanyRolesForComplain with listType=target */
export const getAllCompanyRolesForComplainCreate = async (companyId: string) => {
    const all = await getAllCompanyRolesForComplain(companyId);
    return all.map(({ _id, roleName }) => ({ _id, roleName }));
};

export const validateComplainAssignRole = async (roleId: string, companyId: string) => {
    const role = await Role.findOne({
        _id: roleId,
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    }).select("_id roleName");

    if (!role) {
        throwError("complain.invalid_assign_role", StatusCodes.BAD_REQUEST);
    }

    // const hasPermission = await validateCompanyRoleComplainPermission(roleId, companyId);
    // if (!hasPermission) {
    //     throwError("complain.role_no_complain_permission", StatusCodes.BAD_REQUEST);
    // }

    return role;
};

/** @deprecated Use validateComplainAssignRole */
export const validateComplainTargetRole = validateComplainAssignRole;

export const validateComplainRole = async (roleId: string, companyId: string) => {
    const roles = await getCompanyRolesForComplain(companyId);
    const role = roles.find((r) => r._id.toString() === roleId);
    if (!role) {
        throwError("complain.role_no_complain_permission", StatusCodes.BAD_REQUEST);
    }
    return role;
};

export const getUsersByRoleIdForComplain = async (roleId: string, companyId: string) => {
    return User.find({
        companyId,
        roleId: new mongoose.Types.ObjectId(roleId),
        isActive: 1,
        isDeleted: 0,
        userType: UserType.COMPANY_ROLE,
    })
        .select("_id name email mobile profileImage")
        .sort({ name: 1 })
        .lean();
};

export const validateAssignToUserIds = async (
    userIds: string[] | undefined,
    roleId: string,
    companyId: string
) => {
    if (!userIds?.length) return [];
    const validUsers = await User.find({
        _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) },
        companyId,
        roleId: new mongoose.Types.ObjectId(roleId),
        isActive: 1,
        isDeleted: 0,
    }).select("_id");

    if (validUsers.length !== userIds.length) {
        throwError("complain.invalid_assigned_users", StatusCodes.BAD_REQUEST);
    }
    return validUsers.map((u) => u._id);
};

export const getComplainAssignmentRecipients = async (params: {
    assignType?: number | null;
    assignToRoleId?: mongoose.Types.ObjectId | string | null;
    assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
    assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
    assignToUserIds?: mongoose.Types.ObjectId[] | string[] | null;
    companyId: string;
}) => {
    const recipients: { id: string; type: number }[] = [];

    if (params.assignType === ComplainAssignType.ROLE && params.assignToRoleId) {
        if (params.assignToUserIds?.length) {
            for (const userId of params.assignToUserIds) {
                recipients.push({ id: userId.toString(), type: UserType.COMPANY_ROLE });
            }
        } else {
            const roleUsers = await User.find({
                companyId: params.companyId,
                roleId: new mongoose.Types.ObjectId(String(params.assignToRoleId)),
                isActive: 1,
                isDeleted: 0,
            }).select("_id userType");
            recipients.push(...roleUsers.map((u) => ({ id: u._id.toString(), type: u.userType })));
        }
    }

    if (params.assignType === ComplainAssignType.SITE_MANAGER && params.assignToSiteManagementId) {
        recipients.push({
            id: params.assignToSiteManagementId.toString(),
            type: UserType.SITE_MANAGEMENT,
        });
    }

    if (params.assignType === ComplainAssignType.SITE_SUPERVISOR && params.assignToSiteSupervisorId) {
        recipients.push({
            id: params.assignToSiteSupervisorId.toString(),
            type: UserType.SITE_SUPERVISOR,
        });
    }

    return recipients;
};

const dedupeRecipients = (recipients: { id: string; type: number }[]) => {
    const seen = new Set<string>();
    return recipients.filter((recipient) => {
        if (seen.has(recipient.id)) return false;
        seen.add(recipient.id);
        return true;
    });
};

/** Company, company roles that can handle complaints, and the current assignee. */
export const getComplainStatusWatchers = async (
    complainDoc: {
        assignType?: number | null;
        assignToRoleId?: mongoose.Types.ObjectId | string | null;
        assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
        assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
        assignToUserIds?: mongoose.Types.ObjectId[] | string[] | null;
    },
    companyId: string
) => {
    const recipients: { id: string; type: number }[] = [];
    const company = await User.findOne({
        _id: companyId,
        userType: UserType.COMPANY,
        isActive: 1,
        isDeleted: 0,
    }).select("_id userType");
    if (company) {
        recipients.push({ id: company._id.toString(), type: company.userType });
    }

    const roleUsers = await User.find({
        companyId,
        userType: UserType.COMPANY_ROLE,
        isActive: 1,
        isDeleted: 0,
    }).select("_id roleId userType");
    for (const roleUser of roleUsers) {
        if (!roleUser.roleId) continue;
        const allowed = await validateCompanyRoleComplainPermission(roleUser.roleId.toString(), companyId);
        if (!allowed) continue;
        recipients.push({ id: roleUser._id.toString(), type: roleUser.userType });
    }

    recipients.push(
        ...(await getComplainAssignmentRecipients({
            assignType: complainDoc.assignType,
            assignToRoleId: complainDoc.assignToRoleId,
            assignToSiteManagementId: complainDoc.assignToSiteManagementId,
            assignToSiteSupervisorId: complainDoc.assignToSiteSupervisorId,
            assignToUserIds: complainDoc.assignToUserIds,
            companyId,
        }))
    );

    return dedupeRecipients(recipients);
};

export const hasComplainAssignment = (complainDoc: {
    assignToRoleId?: mongoose.Types.ObjectId | string | null;
    assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
    assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
}) =>
    Boolean(
        complainDoc.assignToRoleId ||
            complainDoc.assignToSiteManagementId ||
            complainDoc.assignToSiteSupervisorId
    );

export const isCompanyComplainViewOnly = (complainDoc: {
    reviewStatus?: number | null;
    assignToRoleId?: mongoose.Types.ObjectId | string | null;
    assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
    assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
}) => {
    const reviewStatus = complainDoc.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    if (reviewStatus === ComplainReviewStatus.PENDING_REVIEW) return true;
    if (reviewStatus === ComplainReviewStatus.APPROVED) return true;
    if (reviewStatus === ComplainReviewStatus.ESCALATED && hasComplainAssignment(complainDoc)) return true;
    return false;
};

export const supervisorHasRoleAccessToComplain = (
    complainDoc: {
        assignToRoleId?: mongoose.Types.ObjectId | string | null;
        assignToUserIds?: mongoose.Types.ObjectId[] | string[] | null;
        assignType?: number | null;
        reviewStatus?: number | null;
    },
    userId: string,
    roleId?: mongoose.Types.ObjectId | string | null
) => {
    const reviewStatus = complainDoc.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    if (!POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)) return false;
    if (complainDoc.assignType !== ComplainAssignType.ROLE) return false;

    if (complainDoc.assignToUserIds?.length) {
        return complainDoc.assignToUserIds.some((id) => id.toString() === userId);
    }

    if (!roleId || !complainDoc.assignToRoleId) return false;
    return complainDoc.assignToRoleId.toString() === roleId.toString();
};

export const siteHasAccessToComplain = (
    complainDoc: {
        assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
        assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
        assignType?: number | null;
        reviewStatus?: number | null;
    },
    siteUserId: string,
    expectedAssignType?: number | null
) => {
    const reviewStatus = complainDoc.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
    if (!POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)) return false;
    const allowedAssignTypes =
        expectedAssignType != null
            ? [expectedAssignType]
            : [ComplainAssignType.SITE_SUPERVISOR, ComplainAssignType.SITE_MANAGER];
    if (!allowedAssignTypes.includes(Number(complainDoc.assignType))) return false;
    if (Number(complainDoc.assignType) === ComplainAssignType.SITE_MANAGER) {
        return complainDoc.assignToSiteManagementId?.toString() === siteUserId;
    }
    return complainDoc.assignToSiteSupervisorId?.toString() === siteUserId;
};

export const canUserReplyToComplain = async (
    viewer: { _id: string; userType: number; roleId?: string | null },
    complainDoc: {
        status?: number | null;
        reviewStatus?: number | null;
        assignType?: number | null;
        assignToRoleId?: mongoose.Types.ObjectId | string | null;
        assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
        assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
        assignToUserIds?: mongoose.Types.ObjectId[] | string[] | null;
    }
) => {
    const status = complainDoc.status ?? ComplainStatus.IN_PROGRESS;

    if (status === ComplainStatus.RESOLVED || status === ComplainStatus.CLOSED) {
        return false;
    }

    if (viewer.userType === UserType.COMPANY) {
        return !isCompanyComplainViewOnly(complainDoc);
    }

    if (viewer.userType === UserType.COMPANY_ROLE) {
        const isCeo = viewer.roleId ? await checkIfRoleIsCeo(viewer.roleId) : false;
        if (isCeo && complainDoc.reviewStatus === ComplainReviewStatus.ESCALATED) {
            return true;
        }
        return supervisorHasRoleAccessToComplain(complainDoc, viewer._id, viewer.roleId);
    }

    if (viewer.userType === UserType.SITE_SUPERVISOR) {
        return siteHasAccessToComplain(
            complainDoc,
            viewer._id,
            ComplainAssignType.SITE_SUPERVISOR
        );
    }

    if (viewer.userType === UserType.SITE_MANAGEMENT) {
        return siteHasAccessToComplain(complainDoc, viewer._id, ComplainAssignType.SITE_MANAGER);
    }

    return false;
};

export const canUserReassignComplain = async (
    viewer: { userType: number; roleId?: string | null },
    complainDoc: { reviewStatus?: number | null }
) => {
    if (complainDoc.reviewStatus !== ComplainReviewStatus.ESCALATED) return false;
    if (viewer.userType === UserType.COMPANY) return true;
    if (viewer.userType === UserType.COMPANY_ROLE && viewer.roleId) {
        return checkIfRoleIsCeo(viewer.roleId);
    }
    return false;
};

export const canApproveComplain = (complainDoc: { reviewStatus?: number | null; status?: number | null }) =>
    (complainDoc.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW) ===
        ComplainReviewStatus.PENDING_REVIEW &&
    (complainDoc.status ?? ComplainStatus.IN_PROGRESS) !== ComplainStatus.RESOLVED &&
    (complainDoc.status ?? ComplainStatus.IN_PROGRESS) !== ComplainStatus.CLOSED;

export const canUserApproveComplain = async (
    viewer: { userType: number; roleId?: string | null },
    complainDoc: {
        reviewStatus?: number | null;
        status?: number | null;
        assignToRoleId?: mongoose.Types.ObjectId | string | null;
        assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
        assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
    },
    companyId: string
) => {
    const status = complainDoc.status ?? ComplainStatus.IN_PROGRESS;
    if (status === ComplainStatus.RESOLVED || status === ComplainStatus.CLOSED) return false;

    const reviewStatus = complainDoc.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;

    if (viewer.userType === UserType.COMPANY) {
        if (canApproveComplain(complainDoc)) return true;
        if (reviewStatus !== ComplainReviewStatus.ESCALATED) return false;
        const hasCeoUser = (await getCeoRoleUsers(companyId)).length > 0;
        return (
            !hasCeoUser ||
            (!complainDoc.assignToRoleId &&
                !complainDoc.assignToSiteManagementId &&
                !complainDoc.assignToSiteSupervisorId)
        );
    }

    if (viewer.userType === UserType.COMPANY_ROLE && viewer.roleId) {
        const isCeo = await checkIfRoleIsCeo(viewer.roleId);
        if (isCeo && reviewStatus === ComplainReviewStatus.ESCALATED) return true;
    }

    return false;
};

export const assertComplainNotReassignedToCeoAgain = async (
    viewer: { userType: number; roleId?: string | null; userId: string },
    assignType: number,
    assignToRoleId?: string | null
) => {
    if (viewer.userType !== UserType.COMPANY_ROLE) return;

    let supervisorRoleId = viewer.roleId;
    if (!supervisorRoleId) {
        const user = await User.findById(viewer.userId).select("roleId").lean();
        supervisorRoleId = user?.roleId?.toString();
    }

    if (!supervisorRoleId || !(await checkIfRoleIsCeo(supervisorRoleId))) return;

    if (
        Number(assignType) === ComplainAssignType.ROLE &&
        assignToRoleId &&
        String(assignToRoleId) === String(supervisorRoleId)
    ) {
        throwError("complain.cannot_assign_to_ceo_again", StatusCodes.BAD_REQUEST);
    }
};

export const buildComplainAssignmentLookupStages = (): PipelineStage[] => [
    {
        $lookup: {
            from: "roles",
            localField: "assignToRoleId",
            foreignField: "_id",
            as: "assignToRoleData",
            pipeline: [{ $project: { roleName: 1 } }],
        },
    },
    { $unwind: { path: "$assignToRoleData", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "users",
            localField: "assignToSiteManagementId",
            foreignField: "_id",
            as: "assignToSiteManagementData",
            pipeline: [{ $project: { name: 1 } }],
        },
    },
    { $unwind: { path: "$assignToSiteManagementData", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "users",
            localField: "assignToSiteSupervisorId",
            foreignField: "_id",
            as: "assignToSiteSupervisorData",
            pipeline: [{ $project: { name: 1 } }],
        },
    },
    { $unwind: { path: "$assignToSiteSupervisorData", preserveNullAndEmptyArrays: true } },
    {
        $lookup: {
            from: "users",
            localField: "assignToUserIds",
            foreignField: "_id",
            as: "assignToUsersData",
            pipeline: [{ $project: { name: 1 } }],
        },
    },
    {
        $addFields: {
            assignedTo: {
                $cond: {
                    if: {
                        $in: ["$reviewStatus", POST_APPROVAL_COMPLAIN_REVIEW_STATUSES],
                    },
                    then: {
                        $switch: {
                            branches: [
                                {
                                    case: { $eq: ["$assignType", ComplainAssignType.ROLE] },
                                    then: {
                                        $let: {
                                            vars: {
                                                roleName: { $ifNull: ["$assignToRoleData.roleName", ""] },
                                                userNames: {
                                                    $reduce: {
                                                        input: "$assignToUsersData",
                                                        initialValue: "",
                                                        in: {
                                                            $cond: [
                                                                { $eq: ["$$value", ""] },
                                                                "$$this.name",
                                                                { $concat: ["$$value", ", ", "$$this.name"] },
                                                            ],
                                                        },
                                                    },
                                                },
                                            },
                                            in: {
                                                $cond: [
                                                    { $ne: ["$$userNames", ""] },
                                                    {
                                                        $concat: [
                                                            "$$roleName",
                                                            " (Role) - ",
                                                            "$$userNames",
                                                        ],
                                                    },
                                                    {
                                                        $cond: [
                                                            { $ne: ["$$roleName", ""] },
                                                            { $concat: ["$$roleName", " (Role)"] },
                                                            null,
                                                        ],
                                                    },
                                                ],
                                            },
                                        },
                                    },
                                },
                                {
                                    case: { $eq: ["$assignType", ComplainAssignType.SITE_SUPERVISOR] },
                                    then: {
                                        $concat: [
                                            "Site Supervisor: ",
                                            { $ifNull: ["$assignToSiteSupervisorData.name", ""] },
                                        ],
                                    },
                                },
                                {
                                    case: { $eq: ["$assignType", ComplainAssignType.SITE_MANAGER] },
                                    then: {
                                        $concat: [
                                            "Site Management: ",
                                            { $ifNull: ["$assignToSiteManagementData.name", ""] },
                                        ],
                                    },
                                },
                            ],
                            default: {
                                $cond: {
                                    if: { $eq: ["$reviewStatus", ComplainReviewStatus.ESCALATED] },
                                    then: "Company",
                                    else: null,
                                },
                            },
                        },
                    },
                    else: {
                        $ifNull: ["$assignToRoleData.roleName", null],
                    },
                },
            },
        },
    },
];

export const resolveComplainHistoryEntries = async (history: any[]) => {
    const roleIds = new Set<string>();
    const userIds = new Set<string>();

    for (const entry of history) {
        if (entry.assignToRoleId) roleIds.add(entry.assignToRoleId.toString());
        if (entry.assignToSiteManagementId) {
            userIds.add(entry.assignToSiteManagementId.toString());
        }
        if (entry.assignToSiteSupervisorId) {
            userIds.add(entry.assignToSiteSupervisorId.toString());
        }
        if (entry.assignToUserIds?.length) {
            entry.assignToUserIds.forEach((id: mongoose.Types.ObjectId) =>
                userIds.add(id.toString())
            );
        }
        if (entry.actionAssign?.user) userIds.add(entry.actionAssign.user.toString());
    }

    const [roles, users] = await Promise.all([
        roleIds.size
            ? Role.find({ _id: { $in: [...roleIds] } }).select("roleName").lean()
            : [],
        userIds.size
            ? User.find({ _id: { $in: [...userIds] }, isDeleted: 0 }).select("name").lean()
            : [],
    ]);

    const roleMap = new Map(roles.map((r) => [r._id.toString(), r.roleName]));
    const userMap = new Map(users.map((u) => [u._id.toString(), u.name]));

    return history.map((entry) => {
        const resolved = { ...entry };
        if (entry.assignToRoleId) {
            const roleName = roleMap.get(entry.assignToRoleId.toString()) ?? "";
            const assigneeNames = (entry.assignToUserIds ?? [])
                .map((id: mongoose.Types.ObjectId) => userMap.get(id.toString()))
                .filter(Boolean)
                .join(", ");
            resolved.actionAssign = {
                ...entry.actionAssign,
                name: assigneeNames
                    ? `${roleName} (Role) - ${assigneeNames}`
                    : roleName
                      ? `${roleName} (Role)`
                      : entry.actionAssign?.name ?? null,
            };
        } else if (entry.assignToSiteManagementId || entry.assignToSiteSupervisorId) {
            const siteUserId = (
                entry.assignToSiteManagementId || entry.assignToSiteSupervisorId
            ).toString();
            resolved.actionAssign = {
                ...entry.actionAssign,
                name: userMap.get(siteUserId) ?? entry.actionAssign?.name ?? null,
            };
        }
        return resolved;
    });
};

export const applyComplainAssignment = async (params: {
    complainId: mongoose.Types.ObjectId | string;
    complainDoc: any;
    assignment: ComplainAssignmentParams;
    companyId: string;
    actionBy: ComplainAuditUserRef;
    toReviewStatus: ComplainReviewStatus;
    fromReviewStatus: number;
    isApprove?: boolean;
    isReassign?: boolean;
}) => {
    const { assignment, companyId } = params;
    const updatePayload: Record<string, unknown> = {
        assignType: assignment.assignType,
        assignToRoleId: null,
        assignToSiteManagementId: null,
        assignToSiteSupervisorId: null,
        assignToUserIds: [],
        assignedAt: new Date(),
        lastReminderAt: null,
        reviewStatus: params.toReviewStatus,
        escalatedAt: params.isReassign ? null : undefined,
        assignmentNotes: assignment.assignmentNotes?.trim() || null,
    };

    if (params.toReviewStatus === ComplainReviewStatus.APPROVED) {
        updatePayload.approvedAt = new Date();
    }

    let assignToRoleId: mongoose.Types.ObjectId | null = null;
    let assignToSiteManagementId: mongoose.Types.ObjectId | null = null;
    let assignToSiteSupervisorId: mongoose.Types.ObjectId | null = null;
    let assignToUserIds: mongoose.Types.ObjectId[] = [];

    if (assignment.assignType === ComplainAssignType.ROLE) {
        if (!assignment.assignToRoleId || !mongoose.Types.ObjectId.isValid(assignment.assignToRoleId)) {
            throwError("complain.assign_role_required", StatusCodes.BAD_REQUEST);
        }
        await validateComplainRole(assignment.assignToRoleId, companyId);
        assignToRoleId = new mongoose.Types.ObjectId(assignment.assignToRoleId);
        assignToUserIds = await validateAssignToUserIds(
            assignment.assignToUserIds,
            assignment.assignToRoleId,
            companyId
        );
        updatePayload.assignToRoleId = assignToRoleId;
        updatePayload.assignToUserIds = assignToUserIds;
    } else if (
        assignment.assignType === ComplainAssignType.SITE_SUPERVISOR ||
        assignment.assignType === ComplainAssignType.SITE_MANAGER
    ) {
        // Site Management complain: Company Role only (no site assignment).
        // Site Supervisor complain: may assign Site Manager.
        // Guard complain: may assign Site Supervisor or Site Manager.
        const creatorType = params.complainDoc.complainType;
        if (creatorType === ComplainType.SITE_MANAGEMENT) {
            throwError("complain.site_assignment_not_allowed", StatusCodes.BAD_REQUEST);
        }
        if (
            assignment.assignType === ComplainAssignType.SITE_SUPERVISOR &&
            creatorType === ComplainType.SITE_SUPERVISOR
        ) {
            throwError("complain.site_assignment_not_allowed", StatusCodes.BAD_REQUEST);
        }
        const assigneeId =
            assignment.assignType === ComplainAssignType.SITE_MANAGER
                ? assignment.assignToSiteManagementId
                : assignment.assignToSiteSupervisorId;
        if (!assigneeId || !mongoose.Types.ObjectId.isValid(assigneeId)) {
            throwError("complain.assign_site_required", StatusCodes.BAD_REQUEST);
        }
        const expectedUserType =
            assignment.assignType === ComplainAssignType.SITE_MANAGER
                ? UserType.SITE_MANAGEMENT
                : UserType.SITE_SUPERVISOR;
        const site = await User.findOne({
            _id: assigneeId,
            companyId,
            userType: expectedUserType,
            isDeleted: 0,
        }).select("_id");
        if (!site) {
            throwError("complain.invalid_assign_site", StatusCodes.BAD_REQUEST);
        }
        if (assignment.assignType === ComplainAssignType.SITE_MANAGER) {
            assignToSiteManagementId = site._id;
            updatePayload.assignToSiteManagementId = assignToSiteManagementId;
        } else {
            assignToSiteSupervisorId = site._id;
            updatePayload.assignToSiteSupervisorId = assignToSiteSupervisorId;
        }
    } else {
        throwError("complain.invalid_assign_type", StatusCodes.BAD_REQUEST);
    }

    const { complain } = await import("../../models/complainModel");
    await complain.updateOne({ _id: params.complainId }, { $set: updatePayload });

    let actionAssign: ComplainAuditUserRef = { user: null, userType: null };
    if (assignment.assignType === ComplainAssignType.ROLE && assignToRoleId) {
        actionAssign = { user: assignToRoleId, userType: UserType.COMPANY_ROLE };
    } else if (
        assignment.assignType === ComplainAssignType.SITE_MANAGER &&
        assignToSiteManagementId
    ) {
        actionAssign = { user: assignToSiteManagementId, userType: UserType.SITE_MANAGEMENT };
    } else if (
        assignment.assignType === ComplainAssignType.SITE_SUPERVISOR &&
        assignToSiteSupervisorId
    ) {
        actionAssign = { user: assignToSiteSupervisorId, userType: UserType.SITE_SUPERVISOR };
    }

    const historyAction = params.isApprove
        ? ComplainHistoryAction.APPROVED
        : params.isReassign
          ? ComplainHistoryAction.REASSIGNED
          : ComplainHistoryAction.ASSIGNED;

    await addComplainAuditLog({
        complainId: params.complainId,
        actionBy: params.actionBy,
        actionAssign,
        assignToRoleId,
        assignToSiteManagementId,
        assignToSiteSupervisorId,
        assignToUserIds,
        fromStatus: params.fromReviewStatus,
        toStatus: params.toReviewStatus,
        action: historyAction,
        assignmentNotes: assignment.assignmentNotes?.trim() || null,
    });

    return getComplainAssignmentRecipients({
        assignType: assignment.assignType,
        assignToRoleId,
        assignToSiteManagementId,
        assignToSiteSupervisorId,
        assignToUserIds,
        companyId,
    });
};

export const escalateComplainToCeoOrCompany = async (params: {
    complainDoc: any;
    companyId: string;
    escalationMinutes: number;
}) => {
    const { complainDoc, companyId } = params;
    const { Role } = await import("../../models/roleModel");
    const { complain } = await import("../../models/complainModel");
    const previousRecipients = await getComplainAssignmentRecipients({
        assignType: complainDoc.assignType,
        assignToRoleId: complainDoc.assignToRoleId,
        assignToSiteManagementId: complainDoc.assignToSiteManagementId,
        assignToSiteSupervisorId: complainDoc.assignToSiteSupervisorId,
        assignToUserIds: complainDoc.assignToUserIds,
        companyId,
    });

    const ceoRole = await Role.findOne({
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
        $or: [{ roleCode: "CEO" }, { roleCode: null, roleName: "CEO" }],
    }).select("_id");

    const previousReviewStatus =
        complainDoc.reviewStatus ?? ComplainReviewStatus.APPROVED;
    const updateFields: Record<string, unknown> = {
        reviewStatus: ComplainReviewStatus.ESCALATED,
        escalatedAt: new Date(),
        assignedAt: new Date(),
        lastReminderAt: null,
    };

    let assignToRoleId: mongoose.Types.ObjectId | null = null;
    let assignToUserIds: mongoose.Types.ObjectId[] = [];

    if (ceoRole) {
        const hasPermission = await validateCompanyRoleComplainPermission(ceoRole._id.toString(), companyId);
        if (hasPermission) {
            const ceoUsers = await User.find({
                companyId,
                roleId: ceoRole._id,
                isActive: 1,
                isDeleted: 0,
            }).select("_id");

            if (ceoUsers.length > 0) {
                updateFields.assignType = ComplainAssignType.ROLE;
                updateFields.assignToRoleId = ceoRole._id;
                updateFields.assignToSiteManagementId = null;
                updateFields.assignToSiteSupervisorId = null;
                updateFields.assignToUserIds = [];
                assignToRoleId = ceoRole._id;
            } else {
                updateFields.assignType = null;
                updateFields.assignToRoleId = null;
                updateFields.assignToSiteManagementId = null;
                updateFields.assignToSiteSupervisorId = null;
                updateFields.assignToUserIds = [];
            }
        } else {
            updateFields.assignType = null;
            updateFields.assignToRoleId = null;
            updateFields.assignToSiteManagementId = null;
            updateFields.assignToSiteSupervisorId = null;
            updateFields.assignToUserIds = [];
        }
    } else {
        updateFields.assignType = null;
        updateFields.assignToRoleId = null;
        updateFields.assignToSiteManagementId = null;
        updateFields.assignToSiteSupervisorId = null;
        updateFields.assignToUserIds = [];
    }

    await complain.updateOne({ _id: complainDoc._id }, { $set: updateFields });

    await addComplainAuditLog({
        complainId: complainDoc._id,
        actionBy: { user: null, userType: null },
        actionAssign: { user: null, userType: null },
        assignToRoleId,
        assignToSiteManagementId: null,
        assignToSiteSupervisorId: null,
        assignToUserIds,
        fromStatus: previousReviewStatus,
        toStatus: ComplainReviewStatus.ESCALATED,
        action: assignToRoleId
            ? ComplainHistoryAction.ESCALATED
            : ComplainHistoryAction.AUTO_ESCALATED_TO_COMPANY,
        assignmentNotes: `Automatic escalation after ${params.escalationMinutes} minutes with no resolution.`,
    });

    const nextRecipients = assignToRoleId
        ? await getComplainAssignmentRecipients({
              assignType: ComplainAssignType.ROLE,
              assignToRoleId,
              companyId,
          })
        : await getCeoRoleUsers(companyId);

    return dedupeRecipients([...nextRecipients, ...previousRecipients]);
};

export { getActiveSiteForGuard, getCeoRoleUsers, checkIfRoleIsCeo };
