import cron from "node-cron";
import moment from "moment";
import { complain } from "../models/complainModel";
import { CompnaySetting } from "../models/SettingModel";
import {
    ComplainReviewStatus,
    ComplainStatus,
    NotificationType,
    UserType,
} from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import {
    escalateComplainToCeoOrCompany,
    getComplainAssignmentRecipients,
    POST_APPROVAL_COMPLAIN_REVIEW_STATUSES,
} from "../utils/helper/complainHelper";

const TERMINAL_STATUSES = [ComplainStatus.RESOLVED, ComplainStatus.CLOSED];

const processComplainRemindersAndEscalation = async () => {
    try {
        const now = moment.utc();
        const openComplaints = await complain
            .find({
                isDeleted: 0,
                status: { $nin: TERMINAL_STATUSES },
            })
            .lean();

        const companySettingsCache = new Map<string, { complaintReminderMinutes?: number; complaintEscalationMinutes?: number }>();

        for (const complaintDoc of openComplaints) {
            const companyId = complaintDoc.companyId?.toString();
            if (!companyId) continue;

            let companySetting = companySettingsCache.get(companyId);
            if (!companySetting) {
                companySetting = await CompnaySetting.findOne({ companyId, isDeleted: 0 }).lean();
                if (companySetting) {
                    companySettingsCache.set(companyId, companySetting);
                }
            }

            const reminderMinutes = companySetting?.complaintReminderMinutes ?? 1440;
            const escalationMinutes = companySetting?.complaintEscalationMinutes ?? 2880;
            const reviewStatus = complaintDoc.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;

            if (reviewStatus === ComplainReviewStatus.PENDING_REVIEW) {
                const lastReminderTime = (complaintDoc as any).lastReminderAt || (complaintDoc as any).createdAt;
                const reminderCutoff = now.clone().subtract(reminderMinutes, "minutes").toDate();
                if (lastReminderTime <= reminderCutoff) {
                    await sendNotification({
                        senderId: companyId,
                        recipientId: companyId,
                        notificationType: NotificationType.COMPLAIN_REMINDER,
                        complainId: complaintDoc._id.toString(),
                        message: `Please review the complaint "${complaintDoc.subject || complaintDoc.complainNumber || "Details"}".`,
                    });
                    await complain.updateOne(
                        { _id: complaintDoc._id },
                        { $set: { lastReminderAt: now.toDate() } }
                    );
                }
                continue;
            }

            if (!POST_APPROVAL_COMPLAIN_REVIEW_STATUSES.includes(reviewStatus)) continue;

            const lastActionTime = complaintDoc.assignedAt || complaintDoc.approvedAt || (complaintDoc as any).createdAt;
            const lastReminderTime = complaintDoc.lastReminderAt || lastActionTime;
            const reminderCutoff = now.clone().subtract(reminderMinutes, "minutes").toDate();
            const escalationCutoff = now.clone().subtract(escalationMinutes, "minutes").toDate();

            if (lastReminderTime <= reminderCutoff) {
                const recipients =
                    reviewStatus === ComplainReviewStatus.ESCALATED &&
                    !complaintDoc.assignToRoleId &&
                    !complaintDoc.assignToSiteId
                        ? [{ id: companyId, type: UserType.COMPANY }]
                        : await getComplainAssignmentRecipients({
                              assignType: complaintDoc.assignType,
                              assignToRoleId: complaintDoc.assignToRoleId as any,
                              assignToSiteId: complaintDoc.assignToSiteId as any,
                              assignToUserIds: complaintDoc.assignToUserIds as any,
                              companyId,
                          });

                await Promise.all(
                    recipients.map((rec) =>
                        sendNotification({
                            senderId: companyId,
                            recipientId: rec.id,
                            notificationType: NotificationType.COMPLAIN_REMINDER,
                            complainId: complaintDoc._id.toString(),
                            message: `Please check the complaint "${complaintDoc.subject || complaintDoc.complainNumber || "Details"}".`,
                        })
                    )
                );
                await complain.updateOne(
                    { _id: complaintDoc._id },
                    { $set: { lastReminderAt: now.toDate() } }
                );
            }

            if (
                !complaintDoc.escalatedAt &&
                reviewStatus === ComplainReviewStatus.APPROVED &&
                lastActionTime <= escalationCutoff
            ) {
                const recipients = await escalateComplainToCeoOrCompany({
                    complainDoc: complaintDoc,
                    companyId,
                    escalationMinutes,
                });

                await Promise.all(
                    recipients.map((rec) =>
                        sendNotification({
                            senderId: companyId,
                            recipientId: rec.id,
                            notificationType: NotificationType.COMPLAIN_ESCALATED,
                            complainId: complaintDoc._id.toString(),
                        })
                    )
                );
            }
        }
    } catch (error) {
        console.error("Error in complaint SLA cron:", error);
    }
};

export const initializeComplainEscalationCron = () => {
    cron.schedule(
        "*/30 * * * *",
        async () => {
            await processComplainRemindersAndEscalation();
        },
        {
            scheduled: true,
            timezone: "UTC",
        }
    );

    console.log("Complaint reminder and escalation cron initialized to run every 30 minutes (UTC)");
};
