import mongoose, { PipelineStage } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { SupportTicket } from "../../models/supportTicketModel";
import { Role } from "../../models/roleModel";
import { Permission } from "../../models/permissionModel";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { throwError } from "../handler/errorHandler";
import {
    SupportTicketAssignType,
    SupportTicketHistoryAction,
    SupportTicketReviewStatus,
    SupportTicketStatus,
    UserType,
} from "../enum";
import { Scheduling } from "../../models/schedulingModel";
import moment from "moment";

export const GUARD_SITE_USER_TYPES = [
    UserType.GUARD,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
];
export const COMPANY_ADMIN_TICKET_USER_TYPES = [UserType.COMPANY, UserType.COMPANY_ROLE];

export const isGuardOrSiteTicket = (userType: number) =>
    GUARD_SITE_USER_TYPES.includes(userType);

export const isCompanyAdminTicket = (userType: number) =>
    COMPANY_ADMIN_TICKET_USER_TYPES.includes(userType);

const ADMIN_SUPPORT_PERMISSIONS = [
    "admin_support_ticket_list",
    "admin_support_ticket_view_chat",
    "admin_support_ticket_send_message",
];

export type SupportTicketAuditUserRef = {
    user: mongoose.Types.ObjectId | string | null;
    userType: number | null;
};

const resolveUserId = (ref?: SupportTicketAuditUserRef | mongoose.Types.ObjectId | string | null) => {
    if (!ref) return null;
    if (typeof ref === "object" && "user" in ref) {
        return ref.user ? new mongoose.Types.ObjectId(String(ref.user)) : null;
    }
    return new mongoose.Types.ObjectId(String(ref));
};

export const addSupportTicketHistoryLog = async (params: {
    ticketId: mongoose.Types.ObjectId | string;
    actionBy?: SupportTicketAuditUserRef | mongoose.Types.ObjectId | string | null;
    actionAssign?: SupportTicketAuditUserRef | mongoose.Types.ObjectId | string | null;
    actionAssignUser?: mongoose.Types.ObjectId | string | null;
    fromStatus?: number | null;
    toStatus: number;
    action: SupportTicketHistoryAction;
    notes?: string | null;
}) => {
    const ticketObjectId = new mongoose.Types.ObjectId(String(params.ticketId));

    const actionBy = resolveUserId(params.actionBy);
    const actionAssign = resolveUserId(params.actionAssign);
    const actionAssignUser = params.actionAssignUser
        ? new mongoose.Types.ObjectId(String(params.actionAssignUser))
        : null;

    const trimmedNotes =
        typeof params.notes === "string" && params.notes.trim().length > 0
            ? params.notes.trim()
            : null;

    const entry = {
        actionBy,
        actionAssign,
        actionAssignUser,
        fromStatus: params.fromStatus ?? null,
        toStatus: params.toStatus,
        action: params.action,
        notes: trimmedNotes,
        createdAt: new Date(),
    };

    await SupportTicket.updateOne(
        { _id: ticketObjectId },
        { $push: { history: entry } }
    );
};

export const validateCompanyRole = async (
    roleId: string,
    companyId: string
) => {
    return Role.findOne({
        _id: roleId,
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    });
};

export const validateCompanyRoleSupportPermission = async (
    roleId: string | mongoose.Types.ObjectId,
    companyId: string
) => {
    const requiredPermissions = [
        "supervisor_support_ticket_list",
        "supervisor_support_ticket_view_chat",
        "supervisor_support_ticket_send_message"
    ];

    const supportPermissions = await Permission.find({
        permissionName: { $in: requiredPermissions },
        isDeleted: 0,
        status: 1,
    }).select("_id");

    if (supportPermissions.length !== requiredPermissions.length) return false;

    const supportPermissionIds = supportPermissions.map(p => p._id.toString());

    const role = await Role.findOne({
        _id: roleId,
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    }).select("permissionIds");

    if (!role) return false;

    const rolePermissionIds = role.permissionIds.map(id => id.toString());

    return supportPermissionIds.every(id => rolePermissionIds.includes(id));
};

export const getCompanyRolesForTicket = async (companyId: string) => {
    const requiredPermissions = [
        "supervisor_support_ticket_list",
        "supervisor_support_ticket_view_chat",
        "supervisor_support_ticket_send_message"
    ];

    const supportPermissions = await Permission.find({
        permissionName: { $in: requiredPermissions },
        isDeleted: 0,
        status: 1,
    }).select("_id");

    const supportPermissionIds = supportPermissions.map(p => p._id.toString());

    const roles = await Role.find({
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    })
        .select("_id roleName permissionIds")
        .sort({ roleName: 1 })
        .lean();

    return roles.map((role) => {
        const rolePermissionIds = (role.permissionIds || []).map(id => id.toString());
        const hasSupportPermission = supportPermissions.length === requiredPermissions.length &&
            supportPermissionIds.every(id => rolePermissionIds.includes(id));

        return {
            _id: role._id.toString(),
            roleName: role.roleName,
            hasSupportPermission,
        };
    }).filter((role) => role.hasSupportPermission).map(({ _id, roleName }) => ({ _id, roleName, hasSupportPermission: true }));
};

export const getCeoRoleUsers = async (companyId: string) => {
    const ceoRole = await Role.findOne({
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
        $or: [
            { roleCode: "CEO" },
            { roleCode: null, roleName: "CEO" }
        ]
    }).select("_id");

    if (!ceoRole) {
        const company = await User.findOne({
            _id: companyId,
            userType: UserType.COMPANY,
            isDeleted: 0,
        }).select("_id userType");
        return company ? [{ id: company._id.toString(), type: UserType.COMPANY }] : [];
    }

    const ceoUsers = await User.find({
        companyId,
        roleId: ceoRole._id,
        isActive: 1,
        isDeleted: 0,
    }).select("_id userType");

    if (ceoUsers.length > 0) {
        return ceoUsers.map((u) => ({ id: u._id.toString(), type: u.userType }));
    }

    const company = await User.findOne({
        _id: companyId,
        userType: UserType.COMPANY,
        isDeleted: 0,
    }).select("_id userType");

    return company ? [{ id: company._id.toString(), type: UserType.COMPANY }] : [];
};

export const checkIfRoleIsCeo = async (roleId: mongoose.ObjectId | mongoose.Types.ObjectId | string | undefined | null): Promise<boolean> => {
    if (!roleId) return false;
    const role = await Role.findOne({
        _id: new mongoose.Types.ObjectId(String(roleId)),
        isDeleted: 0,
        status: 1
    }).select("roleName roleCode");
    if (!role) return false;
    return role.roleCode === "CEO" || (!role.roleCode && role.roleName === "CEO");
};

export const getUsersByRoleId = async (roleId: string, companyId: string) => {
    const users = await User.find({
        companyId,
        roleId: new mongoose.Types.ObjectId(roleId),
        isActive: 1,
        isDeleted: 0,
    }).select("_id userType");

    return users.map((u) => ({ id: u._id.toString(), type: u.userType }));
};

export const validateSupportAssignToUserIds = async (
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
        userType: UserType.COMPANY_ROLE,
    }).select("_id");

    if (validUsers.length !== userIds.length) {
        throwError("support.invalid_assigned_users", StatusCodes.BAD_REQUEST);
    }
    return validUsers.map((u) => u._id);
};

export const getActiveGuardForSite = async (siteId: string) => {
    const activeSchedule = await Scheduling.findOne({
        siteManagementId: siteId,
        isDeleted: 0,
        isCancel: 1,
        assigneeId: { $ne: null },
        fromDate: { $lte: moment.utc().endOf("day").toDate() },
        toDate: { $gte: moment.utc().startOf("day").toDate() },
    })
        .sort({ createdAt: -1 })
        .select("assigneeId")
        .lean();

    return activeSchedule?.assigneeId ?? null;
};

export const getActiveSiteForGuard = async (guardUserId: string) => {
    // Look up the guard's assigned Site Management id from the Guard model
    const guardRecord = await Guard.findOne({
        user: new mongoose.Types.ObjectId(guardUserId),
    })
        .select("siteManagementId")
        .lean();

    if (!guardRecord?.siteManagementId) {
        return null;
    }

    const site = await User.findOne({
        _id: guardRecord.siteManagementId,
        userType: UserType.SITE_MANAGEMENT,
        isDeleted: 0,
    })
        .select("_id name")
        .lean();

    if (!site) return null;

    return { _id: site._id.toString(), name: site.name ?? "" };
};

export const getAssignmentRecipients = async (params: {
    assignType?: number | null;
    assignToRoleId?: mongoose.Types.ObjectId | string | null;
    assignToSiteManagementId?: mongoose.Types.ObjectId | string | null;
    assignToSiteSupervisorId?: mongoose.Types.ObjectId | string | null;
    assignToUserIds?: mongoose.Types.ObjectId[] | string[] | null;
    companyId: string;
}) => {
    const recipients: { id: string; type: number }[] = [];

    if (params.assignType === SupportTicketAssignType.ROLE && params.assignToRoleId) {
        if (params.assignToUserIds?.length) {
            for (const userId of params.assignToUserIds) {
                recipients.push({ id: userId.toString(), type: UserType.COMPANY_ROLE });
            }
        } else {
            const roleUsers = await getUsersByRoleId(
                params.assignToRoleId.toString(),
                params.companyId
            );
            recipients.push(...roleUsers);
        }
    }

    if (params.assignType === SupportTicketAssignType.SITE_MANAGER && params.assignToSiteManagementId) {
        recipients.push({
            id: params.assignToSiteManagementId.toString(),
            type: UserType.SITE_MANAGEMENT,
        });
    }

    if (params.assignType === SupportTicketAssignType.SITE && params.assignToSiteSupervisorId) {
        recipients.push({
            id: params.assignToSiteSupervisorId.toString(),
            type: UserType.SITE_SUPERVISOR,
        });
    }

    return recipients;
};

export const buildGuardSiteTicketProjectionFields = () => ({
    reviewStatus: 1,
    assignType: 1,
    assignToRoleId: 1,
    assignToSiteManagementId: 1,
    assignToSiteSupervisorId: 1,
    defaultSiteManagementId: 1,
    assignToUserIds: 1,
    assignmentNotes: 1,
    firstReminderSentAt: 1,
    finalReminderSentAt: 1,
    escalatedAt: 1,
    approvedAt: 1,
    isResolved: 1,
    resolvedAt: 1,
    resolvedBy: 1,
});

export const buildSupportTicketAssignmentLookupStages = (): PipelineStage[] => [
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
        $addFields: {
            assignedTo: {
                $cond: {
                    if: {
                        $in: [
                            "$reviewStatus",
                            POST_APPROVAL_REVIEW_STATUSES,
                        ],
                    },
                    then: {
                        $switch: {
                            branches: [
                                {
                                    case: {
                                        $in: [
                                            "$assignType",
                                            [
                                                SupportTicketAssignType.ROLE,
                                                SupportTicketAssignType.SUB_ADMIN,
                                            ],
                                        ],
                                    },
                                    then: "$assignToRoleData.roleName",
                                },
                                {
                                    case: { $eq: ["$assignType", SupportTicketAssignType.SITE] },
                                    then: {
                                        $concat: [
                                            "Site Supervisor: ",
                                            { $ifNull: ["$assignToSiteSupervisorData.name", ""] },
                                        ],
                                    },
                                },
                                {
                                    case: {
                                        $eq: ["$assignType", SupportTicketAssignType.SITE_MANAGER],
                                    },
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
                                    if: { $eq: ["$reviewStatus", SupportTicketReviewStatus.ESCALATED] },
                                    then: {
                                        $cond: {
                                            if: {
                                                $in: [
                                                    "$userType",
                                                    COMPANY_ADMIN_TICKET_USER_TYPES,
                                                ],
                                            },
                                            then: "Admin",
                                            else: "Company",
                                        },
                                    },
                                    else: null,
                                }
                            },
                        },
                    },
                    else: null,
                },
            },
        },
    },
];

export const buildSupportTicketListProjection = () => ({
    ...buildGuardSiteTicketProjectionFields(),
    assignToRoleData: { roleName: "$assignToRoleData.roleName" },
    assignToSiteManagementData: { name: "$assignToSiteManagementData.name" },
    assignToSiteSupervisorData: { name: "$assignToSiteSupervisorData.name" },
    assignedTo: 1,
});

export const POST_APPROVAL_REVIEW_STATUSES = [
    SupportTicketReviewStatus.APPROVED,
    SupportTicketReviewStatus.ESCALATED,
];

export const buildSupervisorRoleTicketFilter = (
    roleId: mongoose.Types.ObjectId | string | mongoose.Schema.Types.ObjectId,
    isCeo: boolean = false
) => ({
    assignToRoleId: new mongoose.Types.ObjectId(String(roleId)),
    assignType: SupportTicketAssignType.ROLE,
    reviewStatus: {
        $in: isCeo
            ? [SupportTicketReviewStatus.APPROVED, SupportTicketReviewStatus.ESCALATED]
            : [SupportTicketReviewStatus.APPROVED],
    },
});

export const buildSupervisorTicketAccessFilter = (
    roleId: mongoose.Types.ObjectId | string | mongoose.Schema.Types.ObjectId,
    userId: mongoose.Types.ObjectId | string,
    isCeo: boolean = false
) => {
    const statuses = isCeo
        ? [SupportTicketReviewStatus.APPROVED, SupportTicketReviewStatus.ESCALATED]
        : [SupportTicketReviewStatus.APPROVED];

    return {
        $or: [
            {
                ...buildSupervisorRoleTicketFilter(roleId, isCeo),
                $or: [{ assignToUserIds: { $size: 0 } }, { assignToUserIds: { $exists: false } }],
            },
            {
                assignToUserIds: new mongoose.Types.ObjectId(String(userId)),
                reviewStatus: { $in: statuses },
            },
        ],
    };
};

export const supervisorHasRoleAccessToTicket = (
    ticket: {
        assignToRoleId?: mongoose.Types.ObjectId | string | null;
        assignToUserIds?: mongoose.Types.ObjectId[] | string[] | null;
        assignType?: number | null;
        reviewStatus?: number | null;
    },
    userId: string,
    roleId?: mongoose.Types.ObjectId | string | null
) => {
    if (ticket.reviewStatus == null) return false;
    if (!POST_APPROVAL_REVIEW_STATUSES.includes(ticket.reviewStatus)) return false;
    if (ticket.assignType !== SupportTicketAssignType.ROLE) return false;

    if (ticket.assignToUserIds?.length) {
        return ticket.assignToUserIds.some((id) => id.toString() === userId);
    }

    if (!roleId || !ticket.assignToRoleId) return false;
    return ticket.assignToRoleId.toString() === roleId.toString();
};

export const canApproveTicket = (ticket: {
    status?: number;
    reviewStatus?: number;
    userType?: number;
}) =>
    isGuardOrSiteTicket(ticket.userType ?? 0) &&
    ticket.status !== SupportTicketStatus.CLOSE &&
    ticket.reviewStatus === SupportTicketReviewStatus.PENDING_REVIEW;

export const canUserApproveTicket = (
    viewerUserType: number,
    ticket: Parameters<typeof canApproveTicket>[0] & {
        assignToRoleId?: any;
        assignToSiteManagementId?: any;
        assignToSiteSupervisorId?: any;
    },
    isCeo = false,
    hasCeoUser = true
): boolean => {
    if (viewerUserType === UserType.COMPANY) {
        if (canApproveTicket(ticket)) {
            return true;
        }
        return (
            isGuardOrSiteTicket(ticket.userType ?? 0) &&
            ticket.status !== SupportTicketStatus.CLOSE &&
            ticket.reviewStatus === SupportTicketReviewStatus.ESCALATED &&
            (!hasCeoUser ||
                (!ticket.assignToRoleId &&
                    !ticket.assignToSiteManagementId &&
                    !ticket.assignToSiteSupervisorId))
        );
    }
    if (viewerUserType === UserType.COMPANY_ROLE && isCeo) {
        return (
            isGuardOrSiteTicket(ticket.userType ?? 0) &&
            ticket.status !== SupportTicketStatus.CLOSE &&
            ticket.reviewStatus === SupportTicketReviewStatus.ESCALATED
        );
    }
    return false;
};

export const applyTicketAssignment = async (params: {
    ticket: any;
    assignType: number;
    assignToRoleId?: string | null;
    assignToSiteManagementId?: string | null;
    assignToSiteSupervisorId?: string | null;
    assignToUserIds?: string[] | null;
    assignmentNotes?: string | null;
    companyId: string;
    actionBy: { user: mongoose.Types.ObjectId | string; userType: number };
    isReassign?: boolean;
    isApprove?: boolean;
}) => {
    const updatePayload: Record<string, unknown> = {
        assignType: params.assignType,
        assignmentNotes: params.assignmentNotes?.trim() || null,
        assignToRoleId: null,
        assignToSiteManagementId: null,
        assignToSiteSupervisorId: null,
        assignToUserIds: [],
        reviewStatus: SupportTicketReviewStatus.APPROVED,
        assignedAt: new Date(),
        lastReminderAt: null,
        escalatedAt: null,
    };

    if (params.isApprove) {
        updatePayload.approvedAt = new Date();
    }

    let actionAssign: SupportTicketAuditUserRef = { user: null, userType: null };
    let assignToUserIds: mongoose.Types.ObjectId[] = [];

    if (params.assignType === SupportTicketAssignType.ROLE) {
        if (!params.assignToRoleId || !mongoose.Types.ObjectId.isValid(params.assignToRoleId)) {
            throwError("support.assign_role_required", StatusCodes.BAD_REQUEST);
        }
        const role = await validateCompanyRole(params.assignToRoleId, params.companyId);
        if (!role) {
            throwError("support.invalid_assigned_role", StatusCodes.BAD_REQUEST);
        }
        assignToUserIds = await validateSupportAssignToUserIds(
            params.assignToUserIds,
            params.assignToRoleId,
            params.companyId
        );
        updatePayload.assignToRoleId = params.assignToRoleId;
        updatePayload.assignToUserIds = assignToUserIds;
        actionAssign = { user: params.assignToRoleId, userType: UserType.COMPANY_ROLE };
    } else if (
        params.assignType === SupportTicketAssignType.SITE ||
        params.assignType === SupportTicketAssignType.SITE_MANAGER
    ) {
        const assigneeId =
            params.assignType === SupportTicketAssignType.SITE_MANAGER
                ? params.assignToSiteManagementId
                : params.assignToSiteSupervisorId;
        if (!assigneeId || !mongoose.Types.ObjectId.isValid(assigneeId)) {
            throwError("support.assign_site_required", StatusCodes.BAD_REQUEST);
        }
        const expectedUserType =
            params.assignType === SupportTicketAssignType.SITE_MANAGER
                ? UserType.SITE_MANAGEMENT
                : UserType.SITE_SUPERVISOR;
        const site = await User.findOne({
            _id: assigneeId,
            companyId: params.companyId,
            userType: expectedUserType,
            isDeleted: 0,
        }).select("_id userType");
        if (!site) {
            throwError("support.invalid_assign_site", StatusCodes.BAD_REQUEST);
        }
        if (params.assignType === SupportTicketAssignType.SITE_MANAGER) {
            updatePayload.assignToSiteManagementId = assigneeId;
        } else {
            updatePayload.assignToSiteSupervisorId = assigneeId;
        }
        actionAssign = { user: site._id, userType: expectedUserType };
    } else {
        throwError("support.invalid_assign_type", StatusCodes.BAD_REQUEST);
    }

    await SupportTicket.updateOne({ _id: params.ticket._id }, { $set: updatePayload });

    // Record first specific user selected (if any) for history display
    const actionAssignUser =
        params.assignToUserIds && params.assignToUserIds.length > 0 && mongoose.Types.ObjectId.isValid(params.assignToUserIds[0])
            ? params.assignToUserIds[0]
            : null;

    await addSupportTicketHistoryLog({
        ticketId: params.ticket._id,
        actionBy: params.actionBy,
        actionAssign,
        actionAssignUser,
        fromStatus: params.ticket.reviewStatus ?? SupportTicketReviewStatus.PENDING_REVIEW,
        toStatus: SupportTicketReviewStatus.APPROVED,
        action: params.isApprove
            ? SupportTicketHistoryAction.APPROVED
            : params.isReassign
            ? SupportTicketHistoryAction.REASSIGNED
            : SupportTicketHistoryAction.ASSIGNED,
        notes: params.assignmentNotes,
    });

    const recipients = await getAssignmentRecipients({
        assignType: params.assignType,
        assignToRoleId: updatePayload.assignToRoleId as string,
        assignToSiteManagementId: updatePayload.assignToSiteManagementId as string,
        assignToSiteSupervisorId: updatePayload.assignToSiteSupervisorId as string,
        assignToUserIds: updatePayload.assignToUserIds as mongoose.Types.ObjectId[],
        companyId: params.companyId,
    });

    return recipients;
};

export const validateAdminRole = async (roleId: string, adminOwnerId: string) => {
    return Role.findOne({
        _id: roleId,
        userId: new mongoose.Types.ObjectId(adminOwnerId),
        isDeleted: 0,
        status: 1,
    });
};

export const validateAdminRoleSupportPermission = async (
    roleId: string | mongoose.Types.ObjectId,
    adminOwnerId: string
) => {
    const supportPermissions = await Permission.find({
        permissionName: { $in: ADMIN_SUPPORT_PERMISSIONS },
        isDeleted: 0,
        status: 1,
    }).select("_id");

    if (supportPermissions.length !== ADMIN_SUPPORT_PERMISSIONS.length) return false;

    const supportPermissionIds = supportPermissions.map((p) => p._id.toString());

    const role = await Role.findOne({
        _id: roleId,
        userId: new mongoose.Types.ObjectId(adminOwnerId),
        isDeleted: 0,
        status: 1,
    }).select("permissionIds");

    if (!role) return false;

    const rolePermissionIds = role.permissionIds.map((id) => id.toString());
    return supportPermissionIds.every((id) => rolePermissionIds.includes(id));
};

export const getAdminRolesForTicket = async (adminOwnerId: string) => {
    const supportPermissions = await Permission.find({
        permissionName: { $in: ADMIN_SUPPORT_PERMISSIONS },
        isDeleted: 0,
        status: 1,
    }).select("_id");

    const supportPermissionIds = supportPermissions.map((p) => p._id.toString());

    const roles = await Role.find({
        userId: new mongoose.Types.ObjectId(adminOwnerId),
        isDeleted: 0,
        status: 1,
    })
        .select("_id roleName permissionIds")
        .sort({ roleName: 1 })
        .lean();

    return roles.map((role) => {
        const rolePermissionIds = (role.permissionIds || []).map((id) => id.toString());
        const hasSupportPermission =
            supportPermissions.length === ADMIN_SUPPORT_PERMISSIONS.length &&
            supportPermissionIds.every((id) => rolePermissionIds.includes(id));

        return {
            _id: role._id.toString(),
            roleName: role.roleName,
            hasSupportPermission,
        };
    })
        .filter((role) => role.hasSupportPermission)
        .map(({ _id, roleName }) => ({ _id, roleName, hasSupportPermission: true }));
};

export const getSubAdminUsersByRoleId = async (roleId: string, adminOwnerId: string) => {
    const users = await User.find({
        companyId: adminOwnerId,
        roleId: new mongoose.Types.ObjectId(roleId),
        userType: UserType.SUB_ADMIN,
        isActive: 1,
        isDeleted: 0,
    }).select("_id userType");

    return users.map((u) => ({ id: u._id.toString(), type: u.userType }));
};

export const validateAdminAssignToUserIds = async (
    userIds: string[] | undefined,
    roleId: string,
    adminOwnerId: string
) => {
    if (!userIds?.length) {
        return [];
    }
    const validUsers = await User.find({
        _id: { $in: userIds.map((id) => new mongoose.Types.ObjectId(id)) },
        companyId: adminOwnerId,
        roleId: new mongoose.Types.ObjectId(roleId),
        isActive: 1,
        isDeleted: 0,
        userType: UserType.SUB_ADMIN,
    }).select("_id");

    if (validUsers.length !== userIds.length) {
        throwError("support.invalid_assigned_users", StatusCodes.BAD_REQUEST);
    }
    return validUsers.map((u) => u._id);
};

export const getAdminAssignmentRecipients = async (params: {
    assignToRoleId?: mongoose.Types.ObjectId | string | null;
    assignToUserIds?: mongoose.Types.ObjectId[] | string[] | null;
    adminOwnerId: string;
}) => {
    const recipients: { id: string; type: number }[] = [];

    if (params.assignToUserIds?.length) {
        for (const userId of params.assignToUserIds) {
            recipients.push({ id: userId.toString(), type: UserType.SUB_ADMIN });
        }
        return recipients;
    }

    if (params.assignToRoleId) {
        const roleUsers = await getSubAdminUsersByRoleId(
            params.assignToRoleId.toString(),
            params.adminOwnerId
        );
        recipients.push(...roleUsers);
    }

    return recipients;
};

export const isAdminTicketAssignedToSupport = (ticket: {
    userType?: number;
    reviewStatus?: number | null;
    assignToRoleId?: any;
    assignToUserIds?: any[] | null;
}) =>
    isCompanyAdminTicket(ticket.userType ?? 0) &&
    ticket.reviewStatus === SupportTicketReviewStatus.APPROVED &&
    !!(ticket.assignToRoleId || (ticket.assignToUserIds && ticket.assignToUserIds.length > 0));

export const canAdminInteractWithCompanyTicket = (ticket: {
    userType?: number;
    status?: number;
    reviewStatus?: number | null;
}) =>
    isCompanyAdminTicket(ticket.userType ?? 0) &&
    ticket.status !== SupportTicketStatus.CLOSE &&
    ticket.reviewStatus !== SupportTicketReviewStatus.APPROVED;

export const canAdminAssignCompanyTicket = (ticket: {
    userType?: number;
    status?: number;
    reviewStatus?: number | null;
    assignToRoleId?: any;
    assignToUserIds?: any[] | null;
}) => {
    if (
        !isCompanyAdminTicket(ticket.userType ?? 0) ||
        ticket.status === SupportTicketStatus.CLOSE
    ) {
        return false;
    }

    if (ticket.reviewStatus === SupportTicketReviewStatus.ESCALATED) {
        return true;
    }

    return (
        ticket.reviewStatus === SupportTicketReviewStatus.PENDING_REVIEW &&
        !ticket.assignToRoleId &&
        !(ticket.assignToUserIds?.length)
    );
};

export const buildSubAdminTicketAccessFilter = (
    roleId: any,
    userId: string | mongoose.Types.ObjectId
) => {
    const assignedToUser = {
        assignToUserIds: new mongoose.Types.ObjectId(String(userId)),
        reviewStatus: SupportTicketReviewStatus.APPROVED,
        userType: { $in: COMPANY_ADMIN_TICKET_USER_TYPES },
    };

    if (!roleId) {
        return assignedToUser;
    }

    return {
        $or: [
            assignedToUser,
            {
                assignToRoleId: new mongoose.Types.ObjectId(String(roleId)),
                assignType: SupportTicketAssignType.SUB_ADMIN,
                reviewStatus: SupportTicketReviewStatus.APPROVED,
                userType: { $in: COMPANY_ADMIN_TICKET_USER_TYPES },
                $or: [{ assignToUserIds: { $size: 0 } }, { assignToUserIds: { $exists: false } }],
            },
        ],
    };
};

export const subAdminHasAccessToTicket = (
    ticket: {
        assignToRoleId?: any;
        assignToUserIds?: any[] | null;
        assignType?: number | null;
        reviewStatus?: number | null;
        userType?: number;
    },
    userId: string,
    roleId?: any
) => {
    if (!isCompanyAdminTicket(ticket.userType ?? 0)) return false;
    if (ticket.reviewStatus !== SupportTicketReviewStatus.APPROVED) return false;

    if (ticket.assignToUserIds?.length) {
        return ticket.assignToUserIds.some((id) => id.toString() === userId);
    }

    if (
        ticket.assignType === SupportTicketAssignType.SUB_ADMIN &&
        roleId &&
        ticket.assignToRoleId
    ) {
        return ticket.assignToRoleId.toString() === roleId.toString();
    }

    return false;
};

export const applyAdminTicketAssignment = async (params: {
    ticket: any;
    assignToRoleId: string;
    assignToUserIds?: string[];
    assignmentNotes?: string | null;
    adminOwnerId: string;
    actionBy: { user: mongoose.Types.ObjectId | string; userType: number };
    isReassign?: boolean;
}) => {
    if (!params.assignToRoleId || !mongoose.Types.ObjectId.isValid(params.assignToRoleId)) {
        throwError("support.assign_role_required", StatusCodes.BAD_REQUEST);
    }

    const role = await validateAdminRole(params.assignToRoleId, params.adminOwnerId);
    if (!role) {
        throwError("support.invalid_assigned_role", StatusCodes.BAD_REQUEST);
    }

    const hasPermission = await validateAdminRoleSupportPermission(
        params.assignToRoleId,
        params.adminOwnerId
    );
    if (!hasPermission) {
        throwError("support.role_no_support_permission", StatusCodes.BAD_REQUEST);
    }

    const assignToUserIds = await validateAdminAssignToUserIds(
        params.assignToUserIds,
        params.assignToRoleId,
        params.adminOwnerId
    );

    const updatePayload: Record<string, unknown> = {
        assignType: SupportTicketAssignType.SUB_ADMIN,
        assignToRoleId: params.assignToRoleId,
        assignToSiteManagementId: null,
        assignToSiteSupervisorId: null,
        assignToUserIds,
        assignmentNotes: params.assignmentNotes?.trim() || null,
        reviewStatus: SupportTicketReviewStatus.APPROVED,
        assignedAt: new Date(),
        lastReminderAt: null,
        escalatedAt: null,
        approvedAt: params.ticket.approvedAt || new Date(),
    };

    await SupportTicket.updateOne({ _id: params.ticket._id }, { $set: updatePayload });

    const actionAssignUser =
        params.assignToUserIds?.length && mongoose.Types.ObjectId.isValid(params.assignToUserIds[0])
            ? params.assignToUserIds[0]
            : null;

    await addSupportTicketHistoryLog({
        ticketId: params.ticket._id,
        actionBy: params.actionBy,
        actionAssign: { user: params.assignToRoleId, userType: UserType.SUB_ADMIN },
        actionAssignUser,
        fromStatus: params.ticket.reviewStatus ?? SupportTicketReviewStatus.PENDING_REVIEW,
        toStatus: SupportTicketReviewStatus.APPROVED,
        action: params.isReassign
            ? SupportTicketHistoryAction.REASSIGNED
            : SupportTicketHistoryAction.ASSIGNED,
        notes: params.assignmentNotes,
    });

    return getAdminAssignmentRecipients({
        assignToRoleId: params.assignToRoleId,
        assignToUserIds,
        adminOwnerId: params.adminOwnerId,
    });
};

export const reassignAdminTicketToAdmin = async (params: {
    ticket: any;
    escalationMinutes: number;
}) => {
    const updateFields: Record<string, unknown> = {
        escalatedAt: new Date(),
        reviewStatus: SupportTicketReviewStatus.ESCALATED,
        assignedAt: new Date(),
        lastReminderAt: null,
        assignType: null,
        assignToRoleId: null,
        assignToSiteManagementId: null,
        assignToSiteSupervisorId: null,
        assignToUserIds: [],
    };

    await SupportTicket.updateOne({ _id: params.ticket._id }, { $set: updateFields });

    await addSupportTicketHistoryLog({
        ticketId: params.ticket._id,
        actionBy: { user: null, userType: null },
        fromStatus: params.ticket.reviewStatus ?? SupportTicketReviewStatus.APPROVED,
        toStatus: SupportTicketReviewStatus.ESCALATED,
        action: SupportTicketHistoryAction.ESCALATED,
        notes: `Automatic reassignment to Admin after ${params.escalationMinutes} minutes with no response.`,
    });
};

export const getAdminUsers = async () => {
    const admins = await User.find({
        userType: UserType.ADMIN,
        isDeleted: 0,
    }).select("_id userType");

    return admins.map((a) => ({ id: a._id.toString(), type: a.userType }));
};
