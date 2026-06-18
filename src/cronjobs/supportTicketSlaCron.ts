import cron from "node-cron";
import moment from "moment";
import { SupportTicket } from "../models/supportTicketModel";
import {
    NotificationType,
    SupportTicketReviewStatus,
    SupportTicketStatus,
    UserType,
} from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import {
    addSupportTicketHistoryLog,
    FINAL_REMINDER_HOURS,
    FIRST_REMINDER_HOURS,
    getCeoRoleUsers,
    getSlaStakeholderRecipients,
    GUARD_SITE_USER_TYPES,
    isGuardOrSiteTicket,
    SLA_HOURS,
} from "../utils/helper/supportTicketHelper";
import { SupportTicketHistoryAction } from "../utils/enum";
import { getCompanyIdFromTicketCreator } from "../utils/helper/supportTicketCronHelper";

const processSupportTicketSla = async () => {
    try {
        const now = moment.utc();
        const firstReminderCutoff = now.clone().subtract(FIRST_REMINDER_HOURS, "hours").toDate();
        const finalReminderCutoff = now.clone().subtract(FINAL_REMINDER_HOURS, "hours").toDate();
        const escalationCutoff = now.clone().subtract(SLA_HOURS, "hours").toDate();

        const openGuardSiteTickets = await SupportTicket.find({
            isDeleted: 0,
            status: { $ne: SupportTicketStatus.CLOSE },
            userType: { $in: GUARD_SITE_USER_TYPES },
            reviewStatus: {
                $in: [
                    SupportTicketReviewStatus.PENDING_REVIEW,
                    SupportTicketReviewStatus.APPROVED,
                    SupportTicketReviewStatus.ESCALATED,
                ],
            },
        }).lean();

        for (const ticket of openGuardSiteTickets) {
            if (!isGuardOrSiteTicket(ticket.userType)) continue;

            const companyId = await getCompanyIdFromTicketCreator(ticket.userId.toString());
            if (!companyId) continue;

            const createdAt = ticket.createdAt ?? new Date();

            if (
                !ticket.firstReminderSentAt &&
                createdAt <= firstReminderCutoff &&
                !ticket.isResolved
            ) {
                const recipients = await getSlaStakeholderRecipients(ticket, companyId);
                await Promise.all(
                    recipients.map((rec) =>
                        sendNotification({
                            senderId: companyId,
                            recipientId: rec.id,
                            notificationType: NotificationType.SUPPORT_TICKET_SLA_REMINDER,
                            ticketId: ticket._id.toString(),
                            message: "First SLA reminder: 24 hours elapsed since ticket creation.",
                        })
                    )
                );
                ticket.firstReminderSentAt = new Date();
                await SupportTicket.updateOne(
                    { _id: ticket._id },
                    { $set: { firstReminderSentAt: ticket.firstReminderSentAt } }
                );
            }

            if (
                !ticket.finalReminderSentAt &&
                createdAt <= finalReminderCutoff &&
                !ticket.isResolved
            ) {
                const recipients = await getSlaStakeholderRecipients(ticket, companyId);
                await Promise.all(
                    recipients.map((rec) =>
                        sendNotification({
                            senderId: companyId,
                            recipientId: rec.id,
                            notificationType: NotificationType.SUPPORT_TICKET_SLA_REMINDER,
                            ticketId: ticket._id.toString(),
                            message: "Final SLA reminder: ticket will escalate in 6 hours.",
                        })
                    )
                );
                ticket.finalReminderSentAt = new Date();
                await SupportTicket.updateOne(
                    { _id: ticket._id },
                    { $set: { finalReminderSentAt: ticket.finalReminderSentAt } }
                );
            }

            if (
                !ticket.isEscalated &&
                createdAt <= escalationCutoff &&
                !ticket.isResolved &&
                ticket.status !== SupportTicketStatus.CLOSE
            ) {
                const previousStatus = ticket.reviewStatus ?? SupportTicketReviewStatus.PENDING_REVIEW;
                await SupportTicket.updateOne(
                    { _id: ticket._id },
                    {
                        $set: {
                            isEscalated: true,
                            escalatedAt: new Date(),
                            reviewStatus: SupportTicketReviewStatus.ESCALATED,
                        },
                    }
                );

                await addSupportTicketHistoryLog({
                    ticketId: ticket._id,
                    actionBy: { user: null, userType: null },
                    fromStatus: previousStatus,
                    toStatus: SupportTicketReviewStatus.ESCALATED,
                    action: SupportTicketHistoryAction.ESCALATED,
                    notes: "Automatic escalation after 48 hours with no resolution.",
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
    } catch (error) {
        console.error("Error in support ticket SLA cron:", error);
    }
};

export const initializeSupportTicketSlaCron = () => {
    cron.schedule(
        "*/30 * * * *",
        async () => {
            await processSupportTicketSla();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("Support ticket SLA cron initialized to run every 30 minutes (UTC)");
};
