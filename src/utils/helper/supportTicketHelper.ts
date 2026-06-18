import mongoose, { PipelineStage } from "mongoose";
import moment from "moment";
import { StatusCodes } from "http-status-codes";
import { SupportTicket } from "../../models/supportTicketModel";
import { Role } from "../../models/roleModel";
import { User } from "../../models/userModel";
import { Scheduling } from "../../models/schedulingModel";
import { throwError } from "../handler/errorHandler";
import {
    SupportTicketAssignType,
    SupportTicketHistoryAction,
    SupportTicketReviewStatus,
    SupportTicketStatus,
    UserType,
} from "../enum";

export const GUARD_SITE_USER_TYPES = [UserType.GUARD, UserType.SITES];
export const SLA_HOURS = 48;
export const FIRST_REMINDER_HOURS = 24;
export const FINAL_REMINDER_HOURS = 42;

export const isGuardOrSiteTicket = (userType: number) =>
    GUARD_SITE_USER_TYPES.includes(userType);

export type SupportTicketAuditUserRef = {
    user: mongoose.Types.ObjectId | string | null;
    userType: number | null;
};

const resolveUserRef = async (ref?: SupportTicketAuditUserRef | null) => {
    if (!ref?.user) {
        return { user: null, userType: null, name: null };
    }
    const userId = new mongoose.Types.ObjectId(String(ref.user));
    const u = await User.findById(userId).select("name").lean();
    return {
        user: userId,
        userType: ref.userType ?? null,
        name: u?.name ?? null,
    };
};

export const addSupportTicketHistoryLog = async (params: {
    ticketId: mongoose.Types.ObjectId | string;
    actionBy?: SupportTicketAuditUserRef;
    actionAssign?: SupportTicketAuditUserRef;
    fromStatus?: number | null;
    toStatus: number;
    action: SupportTicketHistoryAction;
    notes?: string | null;
}) => {
    const ticketObjectId = new mongoose.Types.ObjectId(String(params.ticketId));

    const [actionBy, actionAssign] = await Promise.all([
        resolveUserRef(params.actionBy),
        resolveUserRef(params.actionAssign),
    ]);

    const trimmedNotes =
        typeof params.notes === "string" && params.notes.trim().length > 0
            ? params.notes.trim()
            : null;

    const entry = {
        actionBy,
        actionAssign,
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

export const getCompanyRolesForTicket = async (companyId: string) => {
    return Role.find({
        userId: new mongoose.Types.ObjectId(companyId),
        isDeleted: 0,
        status: 1,
    })
        .select("_id roleName")
        .sort({ roleName: 1 })
        .lean();
};

export const getCeoRoleUsers = async (companyId: string) => {
    const ceoRole = await Role.findOne({
        userId: new mongoose.Types.ObjectId(companyId),
        roleName: "CEO",
        isDeleted: 0,
        status: 1,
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

export const getUsersByRoleId = async (roleId: string, companyId: string) => {
    const users = await User.find({
        companyId,
        roleId: new mongoose.Types.ObjectId(roleId),
        isActive: 1,
        isDeleted: 0,
    }).select("_id userType");

    return users.map((u) => ({ id: u._id.toString(), type: u.userType }));
};

export const getActiveGuardForSite = async (siteId: string) => {
    const activeSchedule = await Scheduling.findOne({
        siteId,
        isDeleted: 0,
        isCancel: 1,
        guardId: { $ne: null },
        fromDate: { $lte: moment.utc().endOf("day").toDate() },
        toDate: { $gte: moment.utc().startOf("day").toDate() },
    })
        .sort({ createdAt: -1 })
        .select("guardId")
        .lean();

    return activeSchedule?.guardId ?? null;
};

export const getActiveSiteForGuard = async (guardUserId: string) => {
    const activeSchedule = await Scheduling.findOne({
        guardId: guardUserId,
        isDeleted: 0,
        isCancel: 1,
        siteId: { $ne: null },
        fromDate: { $lte: moment.utc().endOf("day").toDate() },
        toDate: { $gte: moment.utc().startOf("day").toDate() },
    })
        .sort({ createdAt: -1 })
        .select("siteId")
        .lean();

    if (!activeSchedule?.siteId) {
        return null;
    }

    const site = await User.findOne({
        _id: activeSchedule.siteId,
        userType: UserType.SITES,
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
    assignToSiteId?: mongoose.Types.ObjectId | string | null;
    companyId: string;
}) => {
    const recipients: { id: string; type: number }[] = [];

    if (params.assignType === SupportTicketAssignType.ROLE && params.assignToRoleId) {
        const roleUsers = await getUsersByRoleId(
            params.assignToRoleId.toString(),
            params.companyId
        );
        recipients.push(...roleUsers);
    }

    if (params.assignType === SupportTicketAssignType.SITE && params.assignToSiteId) {
        recipients.push({
            id: params.assignToSiteId.toString(),
            type: UserType.SITES,
        });
    }

    return recipients;
};

export const getSlaStakeholderRecipients = async (ticket: any, companyId: string) => {
    const recipients = await getAssignmentRecipients({
        assignType: ticket.assignType,
        assignToRoleId: ticket.assignToRoleId,
        assignToSiteId: ticket.assignToSiteId,
        companyId,
    });

    const [companies, supervisors] = await Promise.all([
        User.find({ _id: companyId, isActive: 1, isDeleted: 0 }, "_id userType"),
        User.find(
            { companyId, userType: UserType.SUPERVISOR, isActive: 1, isDeleted: 0 },
            "_id userType"
        ),
    ]);

    recipients.push(
        ...companies.map((a) => ({ id: a._id.toString(), type: a.userType })),
        ...supervisors.map((s) => ({ id: s._id.toString(), type: s.userType }))
    );

    if (ticket.userId) {
        const creator = await User.findById(ticket.userId).select("userType");
        if (creator) {
            recipients.push({
                id: ticket.userId.toString(),
                type: creator.userType,
            });
        }
    }

    const unique = new Map<string, { id: string; type: number }>();
    for (const recipient of recipients) {
        unique.set(recipient.id, recipient);
    }

    return Array.from(unique.values());
};

export const buildGuardSiteTicketProjectionFields = () => ({
    reviewStatus: 1,
    assignType: 1,
    assignToRoleId: 1,
    assignToSiteId: 1,
    assignmentNotes: 1,
    firstReminderSentAt: 1,
    finalReminderSentAt: 1,
    isEscalated: 1,
    escalatedAt: 1,
    approvedAt: 1,
    approvedBy: 1,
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
            localField: "assignToSiteId",
            foreignField: "_id",
            as: "assignToSiteData",
            pipeline: [{ $project: { name: 1 } }],
        },
    },
    { $unwind: { path: "$assignToSiteData", preserveNullAndEmptyArrays: true } },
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
                                    case: { $eq: ["$assignType", SupportTicketAssignType.ROLE] },
                                    then: "$assignToRoleData.roleName",
                                },
                                {
                                    case: { $eq: ["$assignType", SupportTicketAssignType.SITE] },
                                    then: {
                                        $concat: [
                                            "Site: ",
                                            { $ifNull: ["$assignToSiteData.name", ""] },
                                        ],
                                    },
                                },
                            ],
                            default: null,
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
    assignToSiteData: { name: "$assignToSiteData.name" },
    assignedTo: 1,
});

export const POST_APPROVAL_REVIEW_STATUSES = [
    SupportTicketReviewStatus.APPROVED,
    SupportTicketReviewStatus.ESCALATED,
];

export const buildSupervisorRoleTicketFilter = (
    roleId: mongoose.Types.ObjectId | string | mongoose.Schema.Types.ObjectId
) => ({
    userType: { $in: [UserType.GUARD, UserType.SITES] },
    assignToRoleId: new mongoose.Types.ObjectId(String(roleId)),
    assignType: SupportTicketAssignType.ROLE,
    reviewStatus: { $in: POST_APPROVAL_REVIEW_STATUSES },
});

export const supervisorHasRoleAccessToTicket = (
    ticket: {
        assignToRoleId?: mongoose.Types.ObjectId | string | null;
        assignType?: number | null;
        reviewStatus?: number | null;
    },
    roleId?: mongoose.Types.ObjectId | string | null
) => {
    if (!roleId || ticket.reviewStatus == null) return false;
    if (!POST_APPROVAL_REVIEW_STATUSES.includes(ticket.reviewStatus)) return false;
    if (ticket.assignType !== SupportTicketAssignType.ROLE) return false;
    return ticket.assignToRoleId?.toString() === roleId.toString();
};

export const canApproveTicket = (ticket: {
    status?: number;
    reviewStatus?: number;
    userType?: number;
}) =>
    isGuardOrSiteTicket(ticket.userType ?? 0) &&
    ticket.status !== SupportTicketStatus.CLOSE &&
    ticket.reviewStatus === SupportTicketReviewStatus.PENDING_REVIEW;

export const canUserApproveTicket = (viewerUserType: number, ticket: Parameters<typeof canApproveTicket>[0]) =>
    viewerUserType === UserType.COMPANY && canApproveTicket(ticket);

export const applyTicketAssignment = async (params: {
    ticket: any;
    assignType: number;
    assignToRoleId?: string | null;
    assignToSiteId?: string | null;
    assignmentNotes?: string | null;
    companyId: string;
    actionBy: { user: mongoose.Types.ObjectId | string; userType: number };
    isReassign?: boolean;
}) => {
    const updatePayload: Record<string, unknown> = {
        assignType: params.assignType,
        assignmentNotes: params.assignmentNotes?.trim() || null,
        assignToRoleId: null,
        assignToSiteId: null,
    };

    let actionAssign: SupportTicketAuditUserRef = { user: null, userType: null };

    if (params.assignType === SupportTicketAssignType.ROLE) {
        if (!params.assignToRoleId || !mongoose.Types.ObjectId.isValid(params.assignToRoleId)) {
            throwError("support.assign_role_required", StatusCodes.BAD_REQUEST);
        }
        const role = await validateCompanyRole(params.assignToRoleId, params.companyId);
        if (!role) {
            throwError("support.invalid_assigned_role", StatusCodes.BAD_REQUEST);
        }
        updatePayload.assignToRoleId = params.assignToRoleId;
        actionAssign = { user: params.assignToRoleId, userType: UserType.SUPERVISOR };
    } else if (params.assignType === SupportTicketAssignType.SITE) {
        if (!params.assignToSiteId || !mongoose.Types.ObjectId.isValid(params.assignToSiteId)) {
            throwError("support.assign_site_required", StatusCodes.BAD_REQUEST);
        }
        const site = await User.findOne({
            _id: params.assignToSiteId,
            companyId: params.companyId,
            userType: UserType.SITES,
            isDeleted: 0,
        }).select("_id userType");
        if (!site) {
            throwError("support.invalid_assign_site", StatusCodes.BAD_REQUEST);
        }
        updatePayload.assignToSiteId = params.assignToSiteId;
        actionAssign = { user: site._id, userType: UserType.SITES };
    } else {
        throwError("support.invalid_assign_type", StatusCodes.BAD_REQUEST);
    }

    await SupportTicket.updateOne({ _id: params.ticket._id }, { $set: updatePayload });

    await addSupportTicketHistoryLog({
        ticketId: params.ticket._id,
        actionBy: params.actionBy,
        actionAssign,
        fromStatus: params.ticket.reviewStatus ?? SupportTicketReviewStatus.NONE,
        toStatus: SupportTicketReviewStatus.APPROVED,
        action: params.isReassign
            ? SupportTicketHistoryAction.REASSIGNED
            : SupportTicketHistoryAction.ASSIGNED,
        notes: params.assignmentNotes,
    });

    const recipients = await getAssignmentRecipients({
        assignType: params.assignType,
        assignToRoleId: updatePayload.assignToRoleId as string,
        assignToSiteId: updatePayload.assignToSiteId as string,
        companyId: params.companyId,
    });

    return recipients;
};
