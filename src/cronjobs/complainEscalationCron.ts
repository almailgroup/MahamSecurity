import cron from "node-cron";
import moment from "moment";
import { complain } from "../models/complainModel";
import { CompnaySetting } from "../models/SettingModel";
import {
    ComplainAssignType,
    ComplainReviewStatus,
    ComplainStatus,
    NotificationType,
    UserType,
    ComplainHistoryAction
} from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { Role } from "../models/roleModel";
import { User } from "../models/userModel";
import mongoose from "mongoose";
import { addComplainAuditLog } from "../utils/helper/complainHistoryHelper";
import { emitNotificationToUser } from "../utils/helper/socketHelper";
import {
    escalateComplainToCeoOrCompany,
    getComplainAssignmentRecipients,
    POST_APPROVAL_COMPLAIN_REVIEW_STATUSES,
    validateCompanyRoleComplainPermission,
} from "../utils/helper/complainHelper";

const processComplainRemindersAndEscalation = async () => {
    try {
        const now = moment.utc();
        const openComplaints = await complain
            .find({
                isDeleted: 0,
                status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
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
                        !complaintDoc.assignToSiteManagementId &&
                        !complaintDoc.assignToSiteSupervisorId
                        ? [{ id: companyId, type: UserType.COMPANY }]
                        : await getComplainAssignmentRecipients({
                            assignType: complaintDoc.assignType,
                            assignToRoleId: complaintDoc.assignToRoleId as any,
                            assignToSiteManagementId: complaintDoc.assignToSiteManagementId as any,
                            assignToSiteSupervisorId: complaintDoc.assignToSiteSupervisorId as any,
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
                    recipients
                        .filter((rec) => rec.type !== UserType.SITE_MANAGEMENT)
                        .map((rec) =>
                            sendNotification({
                                senderId: companyId,
                                recipientId: rec.id,
                                notificationType: NotificationType.COMPLAIN_ESCALATED,
                                complainId: complaintDoc._id.toString(),
                            })
                        )
                );
            }

            // CEO re-assignment sweep:
            // If complaint is ESCALATED with no CEO assignment (company fallback),
            // but a CEO user has since been created, re-assign the complaint to the CEO role.
            if (
                reviewStatus === ComplainReviewStatus.ESCALATED &&
                complaintDoc.assignType == null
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
                    const hasPermission = await validateCompanyRoleComplainPermission(ceoRole._id.toString(), companyId);
                    if (hasPermission) {
                        const ceoUser = await User.findOne({
                            companyId: new mongoose.Types.ObjectId(companyId),
                            roleId: ceoRole._id,
                            userType: UserType.COMPANY_ROLE,
                            isDeleted: 0,
                            isActive: 1
                        }).select("_id");

                        if (ceoUser) {
                            // A CEO now exists — re-assign the complaint from company fallback to CEO role
                            await complain.updateOne(
                                { _id: complaintDoc._id },
                                {
                                    $set: {
                                        assignType: ComplainAssignType.ROLE,
                                        assignToRoleId: ceoRole._id,
                                        assignToSiteManagementId: null,
                                        assignToSiteSupervisorId: null,
                                        lastReminderAt: null,
                                    },
                                }
                            );

                            await addComplainAuditLog({
                                complainId: complaintDoc._id,
                                actionBy: { user: null, userType: null },
                                actionAssign: { user: ceoRole._id, userType: UserType.COMPANY_ROLE },
                                assignToRoleId: ceoRole._id,
                                fromStatus: ComplainReviewStatus.ESCALATED,
                                toStatus: ComplainReviewStatus.ESCALATED,
                                action: ComplainHistoryAction.ESCALATED,
                                assignmentNotes: `Complaint re-assigned to CEO role after CEO user was added to company.`,
                            });

                            await sendNotification({
                                senderId: companyId,
                                recipientId: ceoUser._id.toString(),
                                notificationType: NotificationType.COMPLAIN_ESCALATED,
                                complainId: complaintDoc._id.toString(),
                            });
                            await emitNotificationToUser({
                                userId: companyId,
                                type: "new",
                                payload: {
                                    notificationType: NotificationType.COMPLAIN_ESCALATED,
                                    complainId: complaintDoc._id.toString(),
                                },
                            });
                        }
                    }
                }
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
