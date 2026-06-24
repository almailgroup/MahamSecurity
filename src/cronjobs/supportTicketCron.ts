import cron from "node-cron";
import moment from "moment";
import { SupportTicket } from "../models/supportTicketModel";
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
import {
    addSupportTicketHistoryLog,
    getCeoRoleUsers,
    GUARD_SITE_USER_TYPES,
    isGuardOrSiteTicket,
    getAssignmentRecipients,
} from "../utils/helper/supportTicketHelper";
import { SupportTicketHistoryAction } from "../utils/enum";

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

const processSupportTicketRemider = async () => {
    try {
        const now = moment.utc();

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
                companySetting = await CompnaySetting.findOne({ companyId, isDeleted: 0 }).lean();
                if (companySetting) {
                    companySettingsCache.set(companyId, companySetting);
                }
            }

            const reminderMinutes = companySetting?.supportTicketReminderInterval ?? 1440;
            const escalationMinutes = companySetting?.supportTicketEscalationInterval ?? 2880;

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
                        assignToSiteId: ticket.assignToSiteId?.toString(),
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

                    const updateFields: any = {
                        escalatedAt: new Date(),
                        reviewStatus: SupportTicketReviewStatus.ESCALATED,
                        assignedAt: new Date(),
                        lastReminderAt: null,
                    };

                    let assignedRef: any = null;

                    if (ceoRole) {
                        updateFields.assignType = SupportTicketAssignType.ROLE;
                        updateFields.assignToRoleId = ceoRole._id;
                        assignedRef = { user: ceoRole._id, userType: UserType.SUPERVISOR };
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
                    await Promise.all(
                        ceoRecipients.map((rec) =>
                            sendNotification({
                                senderId: companyId,
                                recipientId: rec.id,
                                notificationType: NotificationType.SUPPORT_TICKET_ESCALATED,
                                ticketId: ticket._id.toString(),
                            })
                        )
                    );
                }
            }
        }
    } catch (error) {
        console.error("Error in support ticket SLA cron:", error);
    }
};

export const initializeSupportTicketRemiderCron = () => {
    cron.schedule(
        "*/30 * * * *",
        async () => {
            await processSupportTicketRemider();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("Support ticket SLA cron initialized to run every 30 minutes (UTC)");
};
