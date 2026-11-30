import cron from "node-cron";
import moment from "moment";
import { SupportTicket } from "../models/supportTicketModel";
import { AdminSetting } from "../models/adminSettingModel";
import { CompnaySetting } from "../models/SettingModel";
import { User } from "../models/userModel";
import mongoose from "mongoose";
import { Role } from "../models/roleModel";
import {
    NotificationType,
    SupportTicketReviewStatus,
    SupportTicketStatus,
    UserType,
    SupportTicketAssignType,
} from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { emitNotificationToUser } from "../utils/helper/socketHelper";
import {
    addSupportTicketHistoryLog,
    getAdminAssignmentRecipients,
    getAdminUsers,
    getCeoRoleUsers,
    GUARD_SITE_USER_TYPES,
    COMPANY_ADMIN_TICKET_USER_TYPES,
    isGuardOrSiteTicket,
    getAssignmentRecipients,
    reassignAdminTicketToAdmin,
    validateCompanyRoleSupportPermission,
} from "../utils/helper/supportTicketHelper";
import { SupportTicketHistoryAction } from "../utils/enum";

const DEFAULT_REMINDER_INTERVAL = 1440;
const DEFAULT_ESCALATION_INTERVAL = 2880;

const getCompanyIdFromTicketCreator = async (creatorUserId: string) => {
    const creator = await User.findOne({ _id: creatorUserId, isDeleted: 0 }).select(
        "companyId userType"
    );
    if (!creator) return null;
    if (creator.companyId) {
        return creator.companyId.toString();
    }
    return creator._id.toString();
};

const processGuardSiteTickets = async (now: moment.Moment) => {
        const openGuardSiteTickets = await SupportTicket.find({
            isDeleted: 0,
            status: { $ne: SupportTicketStatus.CLOSE },
            userType: { $in: GUARD_SITE_USER_TYPES },
        }).lean();
        const companySettingsCache = new Map<string, any>();

        for (const ticket of openGuardSiteTickets) {
            if (!isGuardOrSiteTicket(ticket.userType)) continue;

            const companyId = await getCompanyIdFromTicketCreator(ticket.userId.toString());
            if (!companyId) continue;

            let companySetting = companySettingsCache.get(companyId);
            if (!companySetting) {
                companySetting = await CompnaySetting.findOne({
                    companyId,
                    isDeleted: 0,
                }).lean();
                if (companySetting) {
                    companySettingsCache.set(companyId, companySetting);
                }
            }

            const reminderMinutes =
                companySetting?.supportTicketReminderInterval ?? DEFAULT_REMINDER_INTERVAL;
            const escalationMinutes =
                companySetting?.supportTicketEscalationInterval ?? DEFAULT_ESCALATION_INTERVAL;

            const lastActionTime = ticket.assignedAt || ticket.createdAt;
            const lastReminderTime = ticket.lastReminderAt || lastActionTime;

            const reminderCutoff = now.clone().subtract(reminderMinutes, "minutes").toDate();
            const escalationCutoff = now.clone().subtract(escalationMinutes, "minutes").toDate();
            const reviewStatus = ticket.reviewStatus ?? SupportTicketReviewStatus.PENDING_REVIEW;

            if (reviewStatus === SupportTicketReviewStatus.PENDING_REVIEW) {
                if (lastReminderTime <= reminderCutoff) {
                    await sendNotification({
                        senderId: companyId,
                        recipientId: companyId,
                        notificationType: NotificationType.SUPPORT_TICKET_REMINDER,
                        ticketId: ticket._id.toString(),
                        message: `Please check the support ticket "${ticket.subject || ticket.ticketNo || "Details"}".`,
                    });
                    await SupportTicket.updateOne(
                        { _id: ticket._id },
                        { $set: { lastReminderAt: now.toDate() } }
                    );
                }
            } else if (
                reviewStatus === SupportTicketReviewStatus.APPROVED ||
                reviewStatus === SupportTicketReviewStatus.ESCALATED
            ) {
                if (lastReminderTime <= reminderCutoff) {
                    const recipients = await getAssignmentRecipients({
                        assignType: ticket.assignType,
                        assignToRoleId: ticket.assignToRoleId?.toString(),
                        assignToSiteManagementId: ticket.assignToSiteManagementId?.toString(),
                        assignToSiteSupervisorId: ticket.assignToSiteSupervisorId?.toString(),
                        assignToUserIds: (ticket.assignToUserIds ?? []) as unknown as mongoose.Types.ObjectId[],
                        companyId,
                    });
                    await Promise.all(
                        recipients.map((rec) =>
                            sendNotification({
                                senderId: companyId,
                                recipientId: rec.id,
                                notificationType: NotificationType.SUPPORT_TICKET_REMINDER,
                                ticketId: ticket._id.toString(),
                                message: `Please check the support ticket "${ticket.subject || ticket.ticketNo || "Details"}".`,
                            })
                        )
                    );
                    await SupportTicket.updateOne(
                        { _id: ticket._id },
                        { $set: { lastReminderAt: now.toDate() } }
                    );
                }

                if (
                    reviewStatus === SupportTicketReviewStatus.APPROVED &&
                    !ticket.escalatedAt &&
                    lastActionTime <= escalationCutoff
                ) {
                    const ceoRole = await Role.findOne({
                        userId: new mongoose.Types.ObjectId(companyId),
                        isDeleted: 0,
                        status: 1,
                        $or: [
                            { roleCode: "CEO" },
                            { roleCode: null, roleName: "CEO" }
                        ]
                    }).select("_id");

                    let ceoUser = null;
                    if (ceoRole) {
                        const hasPermission = await validateCompanyRoleSupportPermission(ceoRole._id.toString(), companyId);
                        if (hasPermission) {
                            ceoUser = await User.findOne({
                                companyId: new mongoose.Types.ObjectId(companyId),
                                roleId: ceoRole._id,
                                userType: UserType.COMPANY_ROLE,
                                isDeleted: 0,
                                isActive: 1
                            }).select("_id");
                        }
                    }

                    const previousRecipients = await getAssignmentRecipients({
                        assignType: ticket.assignType,
                        assignToRoleId: ticket.assignToRoleId?.toString(),
                        assignToSiteManagementId: ticket.assignToSiteManagementId?.toString(),
                        assignToSiteSupervisorId: ticket.assignToSiteSupervisorId?.toString(),
                        assignToUserIds: (ticket.assignToUserIds ?? []) as unknown as mongoose.Types.ObjectId[],
                        companyId,
                    });

                    const updateFields: any = {
                        escalatedAt: new Date(),
                        reviewStatus: SupportTicketReviewStatus.ESCALATED,
                        assignedAt: new Date(),
                        lastReminderAt: null,
                        assignToUserIds: [],
                    };

                    let assignedRef: any = null;

                    if (ceoUser) {
                        updateFields.assignType = SupportTicketAssignType.ROLE;
                        updateFields.assignToRoleId = ceoRole._id;
                        updateFields.assignToSiteManagementId = null;
                        updateFields.assignToSiteSupervisorId = null;
                        assignedRef = { user: ceoRole._id, userType: UserType.COMPANY_ROLE };
                    } else {
                        updateFields.assignType = null;
                        updateFields.assignToRoleId = null;
                        updateFields.assignToSiteManagementId = null;
                        updateFields.assignToSiteSupervisorId = null;
                    }

                    await SupportTicket.updateOne(
                        { _id: ticket._id },
                        {
                            $set: updateFields,
                        }
                    );

                    await addSupportTicketHistoryLog({
                        ticketId: ticket._id,
                        actionBy: { user: null, userType: null },
                        actionAssign: assignedRef || undefined,
                        fromStatus: reviewStatus,
                        toStatus: SupportTicketReviewStatus.ESCALATED,
                        action: SupportTicketHistoryAction.ESCALATED,
                        notes: `Automatic escalation after ${escalationMinutes} minutes with no resolution.`,
                    });

                    const ceoRecipients = await getCeoRoleUsers(companyId);
                    const notifiedIds = new Set(ceoRecipients.map((rec) => rec.id));
                    const escalationRecipients = [
                        ...ceoRecipients,
                        ...previousRecipients.filter(
                            (rec) =>
                                !notifiedIds.has(rec.id) &&
                                rec.type !== UserType.SITE_MANAGEMENT
                        ),
                    ];
                    await Promise.all(
                        escalationRecipients.map((rec) =>
                            sendNotification({
                                senderId: companyId,
                                recipientId: rec.id,
                                notificationType: NotificationType.SUPPORT_TICKET_ESCALATED,
                                ticketId: ticket._id.toString(),
                            })
                        )
                    );
                }

                // CEO re-assignment sweep:
                // If ticket is ESCALATED with no CEO assignment (company fallback),
                // but a CEO user has since been created, re-assign the ticket to the CEO role.
                if (
                    reviewStatus === SupportTicketReviewStatus.ESCALATED &&
                    ticket.assignType == null
                ) {
                    const ceoRole = await Role.findOne({
                        userId: new mongoose.Types.ObjectId(companyId),
                        isDeleted: 0,
                        status: 1,
                        $or: [
                            { roleCode: "CEO" },
                            { roleCode: null, roleName: "CEO" }
                        ]
                    }).select("_id");

                    if (ceoRole) {
                        const hasPermission = await validateCompanyRoleSupportPermission(ceoRole._id.toString(), companyId);
                        if (hasPermission) {
                            const ceoUser = await User.findOne({
                                companyId: new mongoose.Types.ObjectId(companyId),
                                roleId: ceoRole._id,
                                userType: UserType.COMPANY_ROLE,
                                isDeleted: 0,
                                isActive: 1
                            }).select("_id");

                            if (ceoUser) {
                                // A CEO now exists — re-assign the ticket from company fallback to CEO role
                                await SupportTicket.updateOne(
                                    { _id: ticket._id },
                                    {
                                        $set: {
                                            assignType: SupportTicketAssignType.ROLE,
                                            assignToRoleId: ceoRole._id,
                                            assignToSiteManagementId: null,
                                            assignToSiteSupervisorId: null,
                                            lastReminderAt: null,
                                        },
                                    }
                                );

                                await addSupportTicketHistoryLog({
                                    ticketId: ticket._id,
                                    actionBy: { user: null, userType: null },
                                    actionAssign: { user: ceoRole._id, userType: UserType.COMPANY_ROLE },
                                    fromStatus: SupportTicketReviewStatus.ESCALATED,
                                    toStatus: SupportTicketReviewStatus.ESCALATED,
                                    action: SupportTicketHistoryAction.ESCALATED,
                                    notes: `Ticket re-assigned to CEO role after CEO user was added to company.`,
                                });

                                await sendNotification({
                                    senderId: companyId,
                                    recipientId: ceoUser._id.toString(),
                                    notificationType: NotificationType.SUPPORT_TICKET_ESCALATED,
                                    ticketId: ticket._id.toString(),
                                });
                                await emitNotificationToUser({
                                    userId: companyId,
                                    type: "new",
                                    payload: {
                                        notificationType: NotificationType.SUPPORT_TICKET_ESCALATED,
                                        ticketId: ticket._id.toString(),
                                    },
                                });
                            }
                        }
                    }
                }
            }
        }
};

const processCompanyAdminTickets = async (now: moment.Moment) => {
        // Company/Supervisor tickets assigned by Admin to a Sub Admin role/users.
        // These intervals are owned by AdminSetting, not company settings.
        const adminOwner = await User.findOne({
            userType: UserType.ADMIN,
            isDeleted: 0,
        }).select("_id");
        const adminOwnerId = adminOwner?._id?.toString();

        if (adminOwnerId) {
            const [adminSetting, openCompanyAdminTickets] = await Promise.all([
                AdminSetting.findOne({}).lean(),
                SupportTicket.find({
                    isDeleted: 0,
                    status: { $ne: SupportTicketStatus.CLOSE },
                    userType: { $in: COMPANY_ADMIN_TICKET_USER_TYPES },
                    reviewStatus: SupportTicketReviewStatus.APPROVED,
                    assignType: SupportTicketAssignType.SUB_ADMIN,
                }).lean(),
            ]);

            const reminderMinutes =
                adminSetting?.supportTicketReminderInterval ?? DEFAULT_REMINDER_INTERVAL;
            const escalationMinutes =
                adminSetting?.supportTicketEscalationInterval ?? DEFAULT_ESCALATION_INTERVAL;

            for (const ticket of openCompanyAdminTickets) {
                const companyId = await getCompanyIdFromTicketCreator(ticket.userId.toString());
                if (!companyId) continue;

                const lastActionTime = ticket.assignedAt || ticket.createdAt;
                const lastReminderTime = ticket.lastReminderAt || lastActionTime;
                const reminderCutoff = now.clone().subtract(reminderMinutes, "minutes").toDate();
                const escalationCutoff = now.clone().subtract(escalationMinutes, "minutes").toDate();

                if (!ticket.escalatedAt && lastActionTime <= escalationCutoff) {
                    const previousRecipients = await getAdminAssignmentRecipients({
                        assignToRoleId: ticket.assignToRoleId?.toString(),
                        assignToUserIds: (ticket.assignToUserIds ?? []) as unknown as mongoose.Types.ObjectId[],
                        adminOwnerId,
                    });
                    await reassignAdminTicketToAdmin({
                        ticket,
                        escalationMinutes,
                    });

                    const adminRecipients = await getAdminUsers();
                    const notifiedIds = new Set(adminRecipients.map((recipient) => recipient.id));
                    const escalationRecipients = [
                        ...adminRecipients,
                        ...previousRecipients.filter((recipient) => !notifiedIds.has(recipient.id)),
                    ];
                    await Promise.all(
                        escalationRecipients.map((recipient) =>
                            sendNotification({
                                senderId: companyId,
                                recipientId: recipient.id,
                                notificationType: NotificationType.SUPPORT_TICKET_ESCALATED,
                                ticketId: ticket._id.toString(),
                                message: `Support ticket "${ticket.subject || ticket.ticketNo || "Details"}" was reassigned to Admin due to inactivity.`,
                            })
                        )
                    );
                    continue;
                }

                if (lastReminderTime <= reminderCutoff) {
                    const recipients = await getAdminAssignmentRecipients({
                        assignToRoleId: ticket.assignToRoleId?.toString(),
                        assignToUserIds: (ticket.assignToUserIds ?? []) as unknown as mongoose.Types.ObjectId[],
                        adminOwnerId,
                    });

                    await Promise.all(
                        recipients.map((recipient) =>
                            sendNotification({
                                senderId: adminOwnerId,
                                recipientId: recipient.id,
                                notificationType: NotificationType.SUPPORT_TICKET_REMINDER,
                                ticketId: ticket._id.toString(),
                                message: `Please check the support ticket "${ticket.subject || ticket.ticketNo || "Details"}".`,
                            })
                        )
                    );

                    await SupportTicket.updateOne(
                        { _id: ticket._id },
                        { $set: { lastReminderAt: now.toDate() } }
                    );
                }
            }
        }
};

const processSupportTicketReminder = async () => {
    try {
        const now = moment.utc();
        await processGuardSiteTickets(now);
        await processCompanyAdminTickets(now);
    } catch (error) {
        console.error("Error in support ticket SLA cron:", error);
    }
};

export const initializeSupportTicketRemiderCron = () => {
    cron.schedule(
        "*/15 * * * *",
        async () => {
            await processSupportTicketReminder();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("Support ticket SLA cron initialized to run every 15 minutes (UTC)");
};
