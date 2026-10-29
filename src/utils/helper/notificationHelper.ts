import { PushToken } from "../../models/pushTokenModel";
import { Notification } from "../../models/notificationModel";
import { AttendanceApprovalType, LeaveApprovalStatus, ManualEntryRequestStatus, NotificationType, UserType } from "../../utils/enum";
import notification from "../firebase/firebaseConfig";
import { emitNotificationToUser } from "./socketHelper";
import {
    ComplainNotificationOptions,
    LeaveCancelNotificationOptions,
    LeaveDecisionNotificationOptions,
    LeaveNotificationOptions,
    SchedulingNotificationOptions,
} from "../interface/notification";
import { User } from "../../models/userModel";
import { sendNotification } from "../../controllers/notification/notificationController";
import { Scheduling } from "../../models/schedulingModel";
import { formatManualEntryRequestActionLabel } from "./manualEntryShiftContextHelper";
import moment from "moment";
import mongoose from "mongoose";
import { isPermission } from "../../middlewares/userPermission";
import { Role } from "../../models/roleModel";
import { RoleTemplate } from "../../models/roleTemplateModel";
import { getSiteSupervisorUserIdsForSite } from "./siteSupervisorHelper";

export const incidentReportNotificationLookupStages = [
    {
        $lookup: {
            from: "incidentreports",
            localField: "incidentReportId",
            foreignField: "_id",
            pipeline: [
                {
                    $lookup: {
                        from: "users",
                        localField: "siteManagementId",
                        foreignField: "_id",
                        pipeline: [
                            {
                                $project: {
                                    name: 1,
                                },
                            },
                        ],
                        as: "site",
                    },
                },
                {
                    $unwind: {
                        path: "$site",
                        preserveNullAndEmptyArrays: true,
                    },
                },
                {
                    $lookup: {
                        from: "users",
                        localField: "siteSupervisorId",
                        foreignField: "_id",
                        pipeline: [
                            {
                                $project: {
                                    name: 1,
                                },
                            },
                        ],
                        as: "siteSupervisor",
                    },
                },
                {
                    $unwind: {
                        path: "$siteSupervisor",
                        preserveNullAndEmptyArrays: true,
                    },
                },
                {
                    $lookup: {
                        from: "users",
                        localField: "guardId",
                        foreignField: "_id",
                        pipeline: [
                            {
                                $project: {
                                    name: 1,
                                    profileImage: 1,
                                },
                            },
                        ],
                        as: "guard",
                    },
                },
                {
                    $unwind: {
                        path: "$guard",
                        preserveNullAndEmptyArrays: true,
                    },
                },
                {
                    $project: {
                        subject: 1,
                        description: 1,
                        document: 1,
                        address: 1,
                        siteResponse: 1,
                        companyResponse: 1,
                        createdAt: 1,
                        site: 1,
                        siteSupervisor: 1,
                        guard: 1,
                    },
                },
            ],
            as: "incidentReportDetails",
        },
    },
    {
        $unwind: {
            path: "$incidentReportDetails",
            preserveNullAndEmptyArrays: true,
        },
    },
];

export async function firebaseNotification(
    title: string,
    body: string,
    data: any,
    userId: string,
    apns: any,
    android: any
) {
    return firebaseNotificationToTopic(title, body, data, String(userId), apns, android);
}

/** FCM broadcast topics for admin mass send (site / guard / company owner). */
export const FCM_BROADCAST_TOPICS = {
    company: "company",
    site: "site",
    guard: "guard",
} as const;

export type FcmBroadcastTopic =
    (typeof FCM_BROADCAST_TOPICS)[keyof typeof FCM_BROADCAST_TOPICS];

export function getBroadcastTopicForUserType(userType: number): FcmBroadcastTopic | null {
    if (userType === UserType.COMPANY) return FCM_BROADCAST_TOPICS.company;
    if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
        return FCM_BROADCAST_TOPICS.site;
    } 
    if (userType === UserType.GUARD) return FCM_BROADCAST_TOPICS.guard;
    return null;
}

export async function firebaseNotificationToTopic(
    title: string,
    body: string,
    data: any,
    topicName: string,
    apns?: any,
    android?: any
) {
    const newData = data?.toObject?.() ?? data;
    const formattedData = flattenAndStringify(newData);
    const topic = String(topicName);

    // Client (portal) filters foreground toasts by recipient identity.
    // Per-user topics are named as userId; broadcast topics are company|site|guard.
    if (
        topic === FCM_BROADCAST_TOPICS.company ||
        topic === FCM_BROADCAST_TOPICS.site ||
        topic === FCM_BROADCAST_TOPICS.guard
    ) {
        formattedData.broadcastTopic = topic;
    } else if (!formattedData.userId) {
        formattedData.userId = topic;
    }

    const message: notification.messaging.TopicMessage = {
        notification: {
            title: title,
            body: body,
        },
        data: formattedData,
        topic,
        ...(apns ? { apns } : {}),
        ...(android ? { android } : {}),
    };

    try {
        const response = await notification.messaging().send(message);
        return { message: "Notification sent successfully", response };
    } catch (error) {
        console.error("Error in send notification :", error);
        // throw error;
    }
}

function flattenAndStringify(obj: any, prefix = ""): Record<string, string> {
    const result: Record<string, string> = {};

    for (const key in obj) {
        if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;

        const value = obj[key];
        const prefixedKey = prefix ? `${prefix}.${key}` : key;

        if (value instanceof mongoose.Types.ObjectId || value?._bsontype === "ObjectID" || (value?.constructor?.name === "ObjectId")) {
            result[prefixedKey] = value.toString();
        } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
            Object.assign(result, flattenAndStringify(value, prefixedKey));
        } else {
            result[prefixedKey] = String(value);
        }
    }

    return result;
}

// Subscribe Notification Topic
export async function subscribeNotificationTopic(notificationTokens: any, topicName: any): Promise<void> {
    const topic = topicName.toString();
    const registration_tokens = notificationTokens;
    try {
        const response = await notification.messaging().subscribeToTopic(registration_tokens, topic);
    } catch (error) {
        console.error("Error subscribing to topic:", error);
    }
}

// UnSubscribe Notification Topic
export async function unsubscribeNotificationTopic(notificationTokens: any, topicName: any): Promise<void> {
    const topic = topicName.toString();
    const registration_tokens = notificationTokens;
    try {
        const response = await notification.messaging().unsubscribeFromTopic(registration_tokens, topic);
    } catch (error) {
        console.error("Error unsubscribing from topic:", error);
    }
}

// Delete and UnSubscribe Notification Topic
export async function deleteAndUnsubscribeNotifcationOnDeleteAcc(userId: any) {
    const findData = await PushToken.find({ userId: userId });
    const pushTokens = findData.map((data) => data.pushToken);
    if (pushTokens.length > 0) {
        await unsubscribeNotificationTopic(pushTokens, userId);
        const user = await User.findById(userId).select("userType").lean();
        const broadcastTopic = user
            ? getBroadcastTopicForUserType(Number(user.userType))
            : null;
        if (broadcastTopic) {
            await unsubscribeNotificationTopic(pushTokens, broadcastTopic);
        }
    }
    await PushToken.deleteMany({ userId: userId });
}

// Delete and UnSubscribe Notification Topic
export async function deleteAndUnsubscribeNotifcation(userId: any, deviceId: string) {
    const findData = await PushToken.find({ userId: userId, deviceId });
    const pushTokens = findData.map((data) => data.pushToken);
    if (pushTokens.length > 0) {
        await unsubscribeNotificationTopic(pushTokens, userId);
        const user = await User.findById(userId).select("userType").lean();
        const broadcastTopic = user
            ? getBroadcastTopicForUserType(Number(user.userType))
            : null;
        if (broadcastTopic) {
            await unsubscribeNotificationTopic(pushTokens, broadcastTopic);
        }
    }
    await PushToken.deleteMany({ userId: userId, deviceId });
}

// Create and Subscribe Notification Topic
export async function createAndSubscribeNotification(userId: any, pushToken: string, deviceId: string) {
    await PushToken.deleteMany({ userId, deviceId });
    await PushToken.create({ userId, pushToken, deviceId });
    // Per-user topic (existing targeted notifications)
    await subscribeNotificationTopic([pushToken], userId);
    // Broadcast topic by role: company | site | guard
    const user = await User.findById(userId).select("userType").lean();
    const broadcastTopic = user
        ? getBroadcastTopicForUserType(Number(user.userType))
        : null;
    if (broadcastTopic) {
        await subscribeNotificationTopic([pushToken], broadcastTopic);
    }
}

export const getNotification = async (notificationId: any) => {
    const [notifications] = await Notification.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(notificationId),
            },
        },
        {
            $lookup: {
                from: "users",
                localField: "senderId",
                foreignField: "_id",
                pipeline: [
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                            profileImage: 1,
                        },
                    },
                ],
                as: "sender",
            },
        },
        {
            $unwind: {
                path: "$sender",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $lookup: {
                from: "scheduledtasks",
                localField: "taskId",
                foreignField: "_id",
                pipeline: [
                    {
                        $lookup: {
                            from: "tasks",
                            localField: "taskId",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        title: 1,
                                        description: 1,
                                    },
                                },
                            ],
                            as: "task",
                        },
                    },
                    {
                        $unwind: {
                            path: "$task",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                    {
                        $lookup: {
                            from: "users",
                            localField: "guardId",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        name: 1,
                                    },
                                },
                            ],
                            as: "guard",
                        },
                    },
                    {
                        $unwind: {
                            path: "$guard",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                    {
                        $lookup: {
                            from: "users",
                            localField: "siteSupervisorId",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        name: 1,
                                    },
                                },
                            ],
                            as: "site",
                        },
                    },
                    {
                        $unwind: {
                            path: "$site",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                    {
                        $project: {
                            _id: 1,
                            startDate: 1,
                            endDate: 1,
                            status: 1,
                            task: 1,
                            guard: 1,
                            site: 1,
                        },
                    },
                ],
                as: "scheduledTask",
            },
        },
        {
            $unwind: {
                path: "$scheduledTask",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $lookup: {
                from: "schedulings",
                localField: "schedulingId",
                foreignField: "_id",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "assigneeId",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        name: 1,
                                    },
                                },
                            ],
                            as: "guard",
                        },
                    },
                    {
                        $unwind: {
                            path: "$guard",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                    {
                        $lookup: {
                            from: "users",
                            localField: "siteManagementId",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        name: 1,
                                    },
                                },
                            ],
                            as: "site",
                        },
                    },
                    {
                        $unwind: {
                            path: "$site",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                    {
                        $project: {
                            fromDate: 1,
                            toDate: 1,
                            isCancel: 1,
                            guard: 1,
                            site: 1,
                        },
                    },
                ],
                as: "schedulings",
            },
        },
        {
            $unwind: {
                path: "$schedulings",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $lookup: {
                from: "leaves",
                localField: "leaveId",
                foreignField: "_id",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "userId",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        name: 1,
                                    },
                                },
                            ],
                            as: "guard",
                        },
                    },
                    {
                        $unwind: {
                            path: "$guard",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                    {
                        $lookup: {
                            from: "users",
                            localField: "approvedBy",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        name: 1,
                                    },
                                },
                            ],
                            as: "approvedBy",
                        },
                    },
                    {
                        $unwind: {
                            path: "$approvedBy",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                ],
                as: "leaves",
            },
        },
        {
            $unwind: {
                path: "$leaves",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $lookup: {
                from: "complains",
                localField: "complainId",
                foreignField: "_id",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "userId",
                            foreignField: "_id",
                            pipeline: [
                                {
                                    $project: {
                                        name: 1,
                                    },
                                },
                            ],
                            as: "site",
                        },
                    },
                    {
                        $unwind: {
                            path: "$site",
                            preserveNullAndEmptyArrays: true,
                        },
                    },
                ],
                as: "complains",
            },
        },
        {
            $unwind: {
                path: "$complains",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $lookup: {
                from: "supporttickets",
                localField: "ticketId",
                foreignField: "_id",
                as: "supportTicketDetails",
            },
        },
        {
            $unwind: {
                path: "$supportTicketDetails",
                preserveNullAndEmptyArrays: true,
            },
        },
        ...incidentReportNotificationLookupStages,
        {
            $lookup: {
                from: "users",
                localField: "siteManagementId",
                foreignField: "_id",
                pipeline: [
                    {
                        $project: {
                            name: 1,
                        },
                    },
                ],
                as: "siteDetails",
            },
        },
        {
            $unwind: {
                path: "$siteDetails",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $lookup: {
                from: "users",
                localField: "siteSupervisorId",
                foreignField: "_id",
                pipeline: [
                    {
                        $project: {
                            name: 1,
                        },
                    },
                ],
                as: "siteSupervisorDetails",
            },
        },
        {
            $unwind: {
                path: "$siteSupervisorDetails",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $lookup: {
                from: "users",
                localField: "guardId",
                foreignField: "_id",
                pipeline: [
                    {
                        $project: {
                            _id: 1,
                            name: 1,
                        },
                    },
                ],
                as: "guardDetails",
            },
        },
        {
            $unwind: {
                path: "$guardDetails",
                preserveNullAndEmptyArrays: true,
            },
        },
        {
            $project: {
                updatedAt: 0,
                __v: 0,
            },
        },
    ]);
    return notifications;
};

// Create notification
export async function createNotification(data: any) {
    try {
        const notification = new Notification(data);
        await notification.save();
        const notificationPayloadData = await getNotification(notification?._id);
        await emitNotificationToUser({
            userId: data?.userId.toString(),
            type: "new",
            payload: notificationPayloadData,
        });
        return notification;
    } catch (error) {
        console.error("Error creating notification:", error);
        throw error;
    }
}

export async function getUnreadNotificationCount(userId: string) {
    const userObjectId = new mongoose.Types.ObjectId(String(userId));
    return await Notification.countDocuments({
        $or: [
            { userId, isRead: false },
            {
                notificationType: NotificationType.SEND_NOTIFICATION,
                recipientIds: userObjectId,
                deletedBy: { $nin: [userObjectId] },
                readBy: { $nin: [userObjectId] },
            },
        ],
    });
}

export type CompanySupervisorNotifyModule = "leave" | "attendance" | "penalty";

const SUPERVISOR_LEAVE_MODULE_PERMISSIONS = {
    [UserType.COMPANY_ROLE]: ["leave_list"],
};

const SUPERVISOR_ATTENDANCE_MODULE_PERMISSIONS = {
    [UserType.COMPANY_ROLE]: ["attendance_list"],
};

const SUPERVISOR_PENALTY_MODULE_PERMISSIONS = {
    [UserType.COMPANY_ROLE]: ["penalty_list"],
};

/** Notify company user and supervisors with module permission. */
export async function sendNotificationToCompanyAndSupervisors(
    companyId: mongoose.Types.ObjectId | string,
    notificationPayload: Record<string, unknown>,
    module: CompanySupervisorNotifyModule
) {
    await sendNotification({
        ...notificationPayload,
        recipientId: companyId,
    });

    const supervisors = await User.find({
        companyId,
        userType: UserType.COMPANY_ROLE,
        isDeleted: 0,
    }).select("_id");

    for (const supervisor of supervisors) {
        const supervisorId = supervisor._id.toString();
        if (supervisorId === notificationPayload.senderId?.toString()) {
            continue;
        }
        const hasPermission = await isPermission(
            supervisorId,
            UserType.COMPANY_ROLE,
            module === "leave"
                ? SUPERVISOR_LEAVE_MODULE_PERMISSIONS
                : module === "penalty"
                    ? SUPERVISOR_PENALTY_MODULE_PERMISSIONS
                    : SUPERVISOR_ATTENDANCE_MODULE_PERMISSIONS
        );

        if (hasPermission) {
            await sendNotification({
                ...notificationPayload,
                recipientId: supervisor._id,
            });
        }
    }
}

// Send leave notification
export const sendLeaveNotifications = async ({
    guard,
    companyId,
    leave,
    createdByType = UserType.GUARD,
    senderId,
    escalatedToCompany = false,
}: LeaveNotificationOptions) => {
    try {
        const isEscalated =
            escalatedToCompany ||
            leave?.siteStatus === LeaveApprovalStatus.ESCALATED;

        const baseNotification = {
            senderId: senderId,
            leaveId: leave._id,
            notificationType: isEscalated
                ? NotificationType.LEAVE_ESCALATED
                : createdByType === UserType.GUARD
                  ? NotificationType.LEAVE_APPLIED
                  : NotificationType.LEAVE_APPLIED_ON_BEHALF,
            ...(isEscalated
                ? {
                      message: `A leave request for employee ${guard?.name || "Employee"} has been escalated to the company (no site supervisor assigned).`,
                  }
                : {}),
        };

        const leaveDateStrings = (leave.leaveDate || []).map((ld: any) => ld.date);

        // Send to site
        const schedules = await Scheduling.find({
            assigneeId: guard._id,
            isDeleted: 0,
            isCancel: 1,
        }).select("siteManagementId fromDate toDate");

        const subjectIsSiteSupervisor = guard?.userType === UserType.SITE_SUPERVISOR;
        const sitePending = leave?.siteStatus === LeaveApprovalStatus.PENDING;
        const notifiedSiteIds = new Set<string>();
        const notifiedSupervisorIds = new Set<string>();
        const applyingSiteId =
            createdByType === UserType.SITE_SUPERVISOR && senderId ? String(senderId) : null;

        // Site-pending create: notify site management + site supervisors only (not company yet).
        // Escalated / site-already-approved / SS subject: skip site actor notify.
        if (!subjectIsSiteSupervisor && sitePending && !isEscalated) {
            for (const schedule of schedules) {
                const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
                const scheduleTo = moment(schedule.toDate).endOf("day").utc();

                for (const leaveDateStr of leaveDateStrings) {
                    const leaveDay = moment(leaveDateStr, "YYYY-MM-DD").startOf("day").utc();

                    if (leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) {
                        const siteIdStr = String(schedule.siteManagementId);
                        if (applyingSiteId && siteIdStr === applyingSiteId) {
                            continue;
                        }
                        if (!notifiedSiteIds.has(siteIdStr)) {
                            await sendNotification({
                                ...baseNotification,
                                recipientId: schedule.siteManagementId,
                                siteManagementId: schedule.siteManagementId,
                            });
                            notifiedSiteIds.add(siteIdStr);

                            const supervisorIds = await getSiteSupervisorUserIdsForSite(
                                schedule.siteManagementId,
                                companyId
                            );
                            for (const supervisorId of supervisorIds) {
                                const ssId = String(supervisorId);
                                if (notifiedSupervisorIds.has(ssId)) continue;
                                if (ssId === String(senderId)) continue;
                                await sendNotification({
                                    ...baseNotification,
                                    recipientId: supervisorId,
                                    siteManagementId: schedule.siteManagementId,
                                    siteSupervisorId: supervisorId,
                                });
                                notifiedSupervisorIds.add(ssId);
                            }
                        }
                    }
                }
            }
            // Site-pending: do not notify company yet (waits for site approve / escalate).
            return;
        }

        // Handle based on creator type
        if (
            createdByType === UserType.GUARD ||
            (createdByType === UserType.SITE_SUPERVISOR && subjectIsSiteSupervisor) ||
            isEscalated
        ) {
            await sendNotificationToCompanyAndSupervisors(companyId, baseNotification, "leave");
        } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(createdByType)) {
            // Company/Supervisor applied → Notify the guard
            await sendNotification({
                ...baseNotification,
                recipientId: guard._id,
            });
        } else if (createdByType === UserType.SITE_SUPERVISOR) {
            await sendNotification({
                ...baseNotification,
                recipientId: guard._id,
            });
            await sendNotificationToCompanyAndSupervisors(companyId, baseNotification, "leave");
        }
    } catch (error) {
        console.error("Error sending leave notifications:", error);
    }
};

export const sendLeaveDecisionNotifications = async ({
    guard,
    leave,
    decisionBy,
    isApproved,
}: LeaveDecisionNotificationOptions) => {
    try {
        const baseNotification = {
            senderId: decisionBy._id,
            notificationType: isApproved ? NotificationType.APPROVE_LEAVE : NotificationType.REJECT_LEAVE,
            leaveId: leave._id,
        };

        // Notify guard
        await sendNotification({
            ...baseNotification,
            recipientId: guard._id,
        });

        // Notify relevant sites with scheduled shifts during leave
        const leaveDateStrings = (leave.leaveDate || []).map((ld: any) => ld.date);

        const schedules = await Scheduling.find({
            assigneeId: guard._id,
            isDeleted: 0,
            isCancel: 1,
        }).select("siteManagementId fromDate toDate");

        const notifiedSiteIds = new Set<string>();

        for (const schedule of schedules) {
            const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
            const scheduleTo = moment(schedule.toDate).endOf("day").utc();

            for (const leaveDateStr of leaveDateStrings) {
                const leaveDay = moment(leaveDateStr, "YYYY-MM-DD").startOf("day").utc();

                if (leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) {
                    const siteIdStr = String(schedule.siteManagementId);
                    if (!notifiedSiteIds.has(siteIdStr)) {
                        await sendNotification({
                            ...baseNotification,
                            recipientId: schedule.siteManagementId,
                        });
                        notifiedSiteIds.add(siteIdStr);
                    }
                }
            }
        }
    } catch (error) {
        console.error("Error sending leave decision notifications:", error);
    }
};

/** Notify leave subject (and related sites) when company cancels the leave. */
export const sendLeaveCancelNotifications = async ({
    guard,
    leave,
    cancelledBy,
}: LeaveCancelNotificationOptions) => {
    try {
        if (!guard?._id || !leave?._id || !cancelledBy?._id) return;

        const baseNotification = {
            senderId: cancelledBy._id,
            notificationType: NotificationType.CANCEL_LEAVE,
            leaveId: leave._id,
        };

        await sendNotification({
            ...baseNotification,
            recipientId: guard._id,
        });

        const leaveDateStrings = (leave.leaveDate || []).map((ld: any) => ld.date);
        const schedules = await Scheduling.find({
            assigneeId: guard._id,
            isDeleted: 0,
            isCancel: 1,
        }).select("siteManagementId fromDate toDate");

        const notifiedSiteIds = new Set<string>();
        for (const schedule of schedules) {
            const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
            const scheduleTo = moment(schedule.toDate).endOf("day").utc();

            for (const leaveDateStr of leaveDateStrings) {
                const leaveDay = moment(leaveDateStr, "YYYY-MM-DD").startOf("day").utc();
                if (!leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) continue;

                const siteIdStr = String(schedule.siteManagementId);
                if (notifiedSiteIds.has(siteIdStr)) continue;

                await sendNotification({
                    ...baseNotification,
                    recipientId: schedule.siteManagementId,
                });
                notifiedSiteIds.add(siteIdStr);
            }
        }
    } catch (error) {
        console.error("Error sending leave cancel notifications:", error);
    }
};

export async function sendSchedulingNotification({
    recipientId,
    recipientType,
    senderId,
    scheduling,
}: SchedulingNotificationOptions) {
    const baseNotification = {
        senderId,
        recipientId,
        notificationType: NotificationType.SCHEDULING_CREATED,
        schedulingId: scheduling._id,
    };

    await sendNotification(baseNotification);
}

export async function sendComplainNotification({
    recipientId,
    recipientType,
    senderId,
    complainId,
}: ComplainNotificationOptions) {
    const baseNotification = {
        senderId,
        recipientId,
        notificationType: NotificationType.COMPLAIN,
        complainId,
    };

    await sendNotification(baseNotification);
}

export async function sendComplainStatusUpdateNotification({
    recipientId,
    recipientType,
    senderId,
    complainId,
}: ComplainNotificationOptions) {
    const baseNotification = {
        senderId,
        recipientId,
        notificationType: NotificationType.COMPLAIN_STATUS_UPDATE,
        complainId,
    };

    await sendNotification(baseNotification);
}

export async function sendComplainEscalatedNotification({
    recipientId,
    recipientType,
    senderId,
    complainId,
}: ComplainNotificationOptions) {
    const baseNotification = {
        senderId,
        recipientId,
        notificationType: NotificationType.COMPLAIN_ESCALATED,
        complainId,
    };

    await sendNotification(baseNotification);
}

export async function sendComplainReplyNotification({
    recipientId,
    recipientType,
    senderId,
    complainId,
}: ComplainNotificationOptions) {
    const baseNotification = {
        senderId,
        recipientId,
        notificationType: NotificationType.COMPLAIN_REPLY,
        complainId,
    };

    await sendNotification(baseNotification);
}

export async function sendComplainReplyAndStatusUpdateNotification({
    recipientId,
    recipientType,
    senderId,
    complainId,
}: ComplainNotificationOptions) {
    const baseNotification = {
        senderId,
        recipientId,
        notificationType: NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE,
        complainId,
    };

    await sendNotification(baseNotification);
}

export async function sendComplainAssignmentNotification({
    recipientId,
    recipientType,
    senderId,
    senderType,
    complainId,
}: ComplainNotificationOptions) {
    const baseNotification = {
        senderId,
        recipientId,
        notificationType: NotificationType.COMPLAIN_ASSIGNED,
        complainId,
    };

    await sendNotification(baseNotification);
}

export async function sendAttendanceApprovalRequestNotifications({
    guardId,
    siteId,
    companyId,
    senderId,
    attendanceId,
    schedulingId,
    approvalType,
    skipSiteRecipients = false,
    escalatedToCompany = false,
    message,
}: {
    guardId: mongoose.Types.ObjectId | string;
    siteId: mongoose.Types.ObjectId | string;
    companyId: mongoose.Types.ObjectId | string;
    senderId: mongoose.Types.ObjectId | string;
    attendanceId: mongoose.Types.ObjectId | string;
    schedulingId: mongoose.Types.ObjectId | string;
    approvalType: AttendanceApprovalType;
    /** Site Supervisor attendance skips site-level approval — notify company only. */
    skipSiteRecipients?: boolean;
    /** No active SS (or cron escalate) — notify company with escalated type. */
    escalatedToCompany?: boolean;
    message?: string;
}) {
    const isEscalated = escalatedToCompany;
    const base = {
        senderId,
        notificationType: isEscalated
            ? NotificationType.ATTENDANCE_APPROVAL_ESCALATED
            : NotificationType.ATTENDANCE_APPROVAL_REQUEST,
        attendanceId,
        schedulingId,
        approvalType,
        siteManagementId: siteId,
        ...(message ? { message } : {}),
    };

    // Escalated or SS-subject (company-only): notify company immediately.
    if (skipSiteRecipients || isEscalated) {
        await sendNotificationToCompanyAndSupervisors(companyId, base, "attendance");
        return;
    }

    // Site-pending: notify site management + site supervisors only (not company yet).
    await sendNotification({ ...base, recipientId: siteId });
    const supervisorIds = await getSiteSupervisorUserIdsForSite(siteId, companyId);
    for (const supervisorId of supervisorIds) {
        if (String(supervisorId) === String(senderId)) continue;
        await sendNotification({
            ...base,
            recipientId: supervisorId,
            siteSupervisorId: supervisorId,
        });
    }
}

export async function sendAttendanceApprovalGrantedNotification({
    guardId,
    senderId,
    attendanceId,
    schedulingId,
    approvalType,
}: {
    guardId: mongoose.Types.ObjectId | string;
    senderId: mongoose.Types.ObjectId | string;
    attendanceId: mongoose.Types.ObjectId | string;
    schedulingId: mongoose.Types.ObjectId | string;
    approvalType: AttendanceApprovalType;
}) {
    await sendNotification({
        senderId,
        recipientId: guardId,
        notificationType: NotificationType.ATTENDANCE_APPROVAL_GRANTED,
        attendanceId,
        schedulingId,
        approvalType,
    });
}

export async function sendAttendanceApprovalRejectedNotification({
    guardId,
    senderId,
    attendanceId,
    schedulingId,
    approvalType,
    rejectionReason,
}: {
    guardId: mongoose.Types.ObjectId | string;
    senderId: mongoose.Types.ObjectId | string;
    attendanceId: mongoose.Types.ObjectId | string;
    schedulingId: mongoose.Types.ObjectId | string;
    approvalType: AttendanceApprovalType;
    rejectionReason?: string | null;
}) {
    await sendNotification({
        senderId,
        recipientId: guardId,
        notificationType: NotificationType.ATTENDANCE_APPROVAL_REJECTED,
        attendanceId,
        schedulingId,
        approvalType,
        rejectionReason,
    });
}

type ManualEntryNotificationRequest = {
    _id: mongoose.Types.ObjectId | string;
    guardId: mongoose.Types.ObjectId | string;
    siteManagementId: mongoose.Types.ObjectId | string;
    schedulingId: mongoose.Types.ObjectId | string;
    actionType?: number | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    penaltyAmount?: number | null;
    status?: ManualEntryRequestStatus;
    appliedActionType?: number | null;
    appliedCheckInTime?: string | null;
    appliedCheckOutTime?: string | null;
    appliedPenaltyAmount?: number | null;
};

async function resolveManualEntryGuardName(
    guardId: mongoose.Types.ObjectId | string
): Promise<string> {
    const guard = await User.findById(guardId).select("name").lean();
    return guard?.name || "Employee";
}

function buildManualEntryActionSummary(request: ManualEntryNotificationRequest): string {
    return formatManualEntryRequestActionLabel({
        actionType: request.actionType,
        status: request.status ?? ManualEntryRequestStatus.PENDING,
        checkInTime: request.checkInTime,
        checkOutTime: request.checkOutTime,
        penaltyAmount: request.penaltyAmount,
        appliedActionType: request.appliedActionType,
        appliedPenaltyAmount: request.appliedPenaltyAmount,
    }).replace(" (Pending)", "");
}

export async function sendManualEntryRequestNotification({
    request,
    companyId,
    senderId,
    guardName,
}: {
    request: ManualEntryNotificationRequest;
    companyId: mongoose.Types.ObjectId | string;
    senderId: mongoose.Types.ObjectId | string;
    guardName?: string;
}) {
    const resolvedGuardName = guardName ?? (await resolveManualEntryGuardName(request.guardId));
    const actionSummary = buildManualEntryActionSummary(request);

    await sendNotificationToCompanyAndSupervisors(
        companyId,
        {
            senderId,
            notificationType: NotificationType.MANUAL_ENTRY_REQUEST,
            manualEntryRequestId: request._id,
            schedulingId: request.schedulingId,
            siteManagementId: request.siteManagementId,
            message: `${resolvedGuardName}: ${actionSummary}. Please review and approve the manual entry request.`,
        },
        "attendance"
    );
}

export async function sendManualEntryApprovedNotification({
    request,
    senderId,
    guardName,
}: {
    request: ManualEntryNotificationRequest;
    senderId: mongoose.Types.ObjectId | string;
    guardName?: string;
}) {
    const resolvedGuardName = guardName ?? (await resolveManualEntryGuardName(request.guardId));
    const approver = await User.findById(senderId).select("name").lean();
    const actionSummary = buildManualEntryActionSummary({
        ...request,
        status: ManualEntryRequestStatus.APPLIED,
    });

    await sendNotification({
        senderId,
        recipientId: request.siteManagementId,
        notificationType: NotificationType.MANUAL_ENTRY_APPROVED,
        manualEntryRequestId: request._id,
        schedulingId: request.schedulingId,
        siteManagementId: request.siteManagementId,
        message: `Manual entry request for ${resolvedGuardName} (${actionSummary}) has been approved by ${approver?.name || "Company"}.`,
    });
}

export async function sendManualEntryRejectedNotification({
    request,
    senderId,
    rejectionReason,
    guardName,
}: {
    request: ManualEntryNotificationRequest;
    senderId: mongoose.Types.ObjectId | string;
    rejectionReason?: string | null;
    guardName?: string;
}) {
    const resolvedGuardName = guardName ?? (await resolveManualEntryGuardName(request.guardId));
    const approver = await User.findById(senderId).select("name").lean();
    const actionSummary = buildManualEntryActionSummary(request);
    const reasonSuffix = rejectionReason?.trim()
        ? ` Reason: ${rejectionReason.trim()}`
        : "";

    await sendNotification({
        senderId,
        recipientId: request.siteManagementId,
        notificationType: NotificationType.MANUAL_ENTRY_REJECTED,
        manualEntryRequestId: request._id,
        schedulingId: request.schedulingId,
        siteManagementId: request.siteManagementId,
        message: `Manual entry request for ${resolvedGuardName} (${actionSummary}) has been rejected by ${approver?.name || "Company"}.${reasonSuffix}`,
    });
}

/**
 * Resolve RoleTemplate._id[] → Role._id[] → User._id[]
 *
 * Same 2-step flow used by getAnnouncementList:
 *   RoleTemplate._id  →  RoleTemplate.roleCode
 *   roleCode          →  Role._id[]  (scoped to companyId when provided)
 *   Role._id[]        →  User._id[]
 */
async function resolveUsersFromRoleTemplateIds(
    roleTemplateIds: mongoose.Types.ObjectId[],
    companyId: mongoose.Types.ObjectId | null
): Promise<mongoose.Types.ObjectId[]> {
    if (!roleTemplateIds.length) return [];

    // Step 1 – RoleTemplate._id → roleCode
    const templates = await RoleTemplate.find({
        _id: { $in: roleTemplateIds },
        isDeleted: 0,
    }).select("roleCode").lean();
    const roleCodes = templates.map((t) => t.roleCode).filter(Boolean);
    if (!roleCodes.length) return [];

    // Step 2 – roleCode → Role._id (company-scoped or global)
    // Role.roleCode is often null (default: null in schema), so we match
    // case-insensitively and also fall back to roleName match.
    const roleFilter: Record<string, any> = {
        isDeleted: 0,
        $or: [
            { roleCode: { $in: roleCodes.map((c) => new RegExp(`^${c}$`, "i")) } },
            { roleName: { $in: roleCodes.map((c) => new RegExp(`^${c}$`, "i")) } },
        ],
    };
    if (companyId) {
        roleFilter.userId = companyId; // Role.userId = company owner
    }
    const roles = await Role.find(roleFilter).select("_id").lean();
    const roleIds = roles.map((r) => r._id as mongoose.Types.ObjectId);

    // Step 3 – Role._id → User._id
    // Also include users whose Role.userId matches companyId directly
    // (covers cases where Role has no roleCode but is assigned to user)
    const userFilter: Record<string, any> = { isDeleted: 0 };
    if (companyId) {
        userFilter.companyId = companyId;
    }

    if (roleIds.length > 0) {
        userFilter.roleId = { $in: roleIds };
    } else {
        // No roles found via roleCode/roleName — fall back to finding roles
        // by company and matching RoleTemplate codes via roleName
        const fallbackRoleFilter: Record<string, any> = { isDeleted: 0 };
        if (companyId) fallbackRoleFilter.userId = companyId;
        const allCompanyRoles = await Role.find(fallbackRoleFilter).select("_id roleName roleCode").lean();
        const matchedRoleIds = allCompanyRoles
            .filter((r) =>
                roleCodes.some(
                    (code) =>
                        (r.roleCode && r.roleCode.toLowerCase() === code.toLowerCase()) ||
                        (r.roleName && r.roleName.toLowerCase() === code.toLowerCase())
                )
            )
            .map((r) => r._id as mongoose.Types.ObjectId);

        if (!matchedRoleIds.length) return [];
        userFilter.roleId = { $in: matchedRoleIds };
    }

    const users = await User.find(userFilter).select("_id").lean();
    return users.map((u) => u._id as mongoose.Types.ObjectId);
}

async function getAnnouncementRecipientIds({
    targetType,
    roleCodes,
    roleIds,
    targetOwner = false,
    companyId,
    createdByType,
}: {
    targetType: number;
    roleCodes: string[];
    roleIds: mongoose.Types.ObjectId[];
    targetOwner?: boolean;
    companyId: mongoose.Types.ObjectId | null;
    createdByType: number;
}): Promise<mongoose.Types.ObjectId[]> {
    const recipientIdSet = new Set<string>();
    const addIds = (ids: mongoose.Types.ObjectId[]) => {
        ids.forEach((id) => recipientIdSet.add(id.toString()));
    };

    const isAll = roleCodes.length === 1 && roleCodes[0]?.toLowerCase() === "all";
    const isAdmin =
        createdByType === UserType.ADMIN || createdByType === UserType.SUB_ADMIN;

    // ── ADMIN / SUB_ADMIN creating ─────────────────────────────────────────
    if (isAdmin) {
        if (targetType === UserType.GUARD) {
            const users = await User.find({ userType: UserType.GUARD, isDeleted: 0 })
                .select("_id").lean();
            addIds(users.map((u) => u._id as mongoose.Types.ObjectId));

        } else if (targetType === UserType.SITE_SUPERVISOR) {
            const users = await User.find({ userType: UserType.SITE_SUPERVISOR, isDeleted: 0 })
                .select("_id").lean();
            addIds(users.map((u) => u._id as mongoose.Types.ObjectId));

        } else if (targetType === UserType.COMPANY) {
            if (isAll) {
                // When "all" is selected, include owners only if targetOwner is true
                if (targetOwner) {
                    const owners = await User.find({
                        userType: UserType.COMPANY,
                        isDeleted: 0,
                    }).select("_id").lean();
                    addIds(owners.map((u) => u._id as mongoose.Types.ObjectId));
                }
                // Always include all company supervisors
                const users = await User.find({
                    userType: {
                        $in: [UserType.COMPANY_ROLE],
                    },
                    isDeleted: 0,
                }).select("_id").lean();
                addIds(users.map((u) => u._id as mongoose.Types.ObjectId));
            } else {
                if (targetOwner) {
                    const owners = await User.find({
                        userType: UserType.COMPANY,
                        isDeleted: 0,
                    }).select("_id").lean();
                    addIds(owners.map((u) => u._id as mongoose.Types.ObjectId));
                }
                if (roleIds.length > 0) {
                    const users = await User.find({
                        $or: [
                            { roleId: { $in: roleIds } },
                            { _id: { $in: await resolveUsersFromRoleTemplateIds(roleIds, null) } },
                        ],
                        isDeleted: 0,
                    }).select("_id").lean();
                    addIds(users.map((u) => u._id as mongoose.Types.ObjectId));
                }
            }
        }
    }
    // ── COMPANY / SUPERVISOR / others creating ─────────────────────────────
    else {
        if (!companyId) return [];

        if (targetType === UserType.GUARD) {
            const users = await User.find({
                userType: UserType.GUARD,
                companyId,
                isDeleted: 0,
            }).select("_id").lean();
            addIds(users.map((u) => u._id as mongoose.Types.ObjectId));

        } else if (targetType === UserType.SITE_SUPERVISOR) {
            const users = await User.find({
                userType: UserType.SITE_SUPERVISOR,
                companyId,
                isDeleted: 0,
            }).select("_id").lean();
            addIds(users.map((u) => u._id as mongoose.Types.ObjectId));

        } else if (targetType === UserType.COMPANY) {
            if (isAll) {
                // When "all" is selected, include owner only if targetOwner is true
                if (targetOwner) {
                    const owner = await User.findOne({
                        _id: companyId,
                        userType: UserType.COMPANY,
                        isDeleted: 0,
                    }).select("_id").lean();
                    if (owner?._id) addIds([owner._id as mongoose.Types.ObjectId]);
                }
                // Always include all company users (except owner, guard, and site)
                const users = await User.find({
                    companyId,
                    userType: {
                        $in: [
                            UserType.COMPANY_ROLE,
                        ],
                    },
                    isDeleted: 0,
                }).select("_id").lean();
                addIds(users.map((u) => u._id as mongoose.Types.ObjectId));
            } else {
                if (targetOwner) {
                    const owner = await User.findOne({
                        _id: companyId,
                        userType: UserType.COMPANY,
                        isDeleted: 0,
                    }).select("_id").lean();
                    if (owner?._id) addIds([owner._id as mongoose.Types.ObjectId]);
                }
                if (roleIds.length > 0) {
                    const resolvedUserIds = await resolveUsersFromRoleTemplateIds(roleIds, companyId);
                    const users = await User.find({
                        companyId,
                        $or: [
                            { roleId: { $in: roleIds } },
                            ...(resolvedUserIds.length > 0 ? [{ _id: { $in: resolvedUserIds } }] : []),
                        ],
                        isDeleted: 0,
                    }).select("_id").lean();
                    addIds(users.map((u) => u._id as mongoose.Types.ObjectId));
                }
            }
        }
    }

    return Array.from(recipientIdSet).map((id) => new mongoose.Types.ObjectId(id));
}

/**
 * Send push/in-app notifications when an announcement is created or updated.
 *
 * Admin side:
 *   targetType = COMPANY + roleCodes ["all"]   → every company owner + all company roles
 *   targetType = COMPANY + targetOwner true    → all company owners
 *   targetType = COMPANY + specific roleIds    → RoleTemplate → Role → User (all companies)
 *   targetType = GUARD                          → all guards system-wide
 *   targetType = SITES                          → all sites system-wide
 *
 * Company side (companyId always set):
 *   targetType = GUARD                          → all guards of that company
 *   targetType = SITES                          → all sites of that company
 *   targetType = COMPANY + roleCodes ["all"]   → company owner + all users of that company
 *   targetType = COMPANY + targetOwner true    → company owner only
 *   targetType = COMPANY + specific roleIds    → RoleTemplate → Role (this company) → User
 */
export async function sendAnnouncementNotifications({
    announcement,
    senderId,
    senderType,
    action = "created",
    announcementPayload,
    previousAnnouncement,
}: {
    announcement: {
        _id: mongoose.Types.ObjectId | string;
        targetType: number;
        targetOwner?: boolean;
        roleCodes: string[];
        roleIds: mongoose.Types.ObjectId[];
        companyId: mongoose.Types.ObjectId | null;
        createdByType: number;
        title: { en: string };
    };
    senderId: mongoose.Types.ObjectId | string;
    senderType: number;
    /** Socket action: created | updated | deleted | statusChanged */
    action?: "created" | "updated" | "deleted" | "statusChanged";
    /** Full announcement object to send via socket (optional, falls back to minimal data) */
    announcementPayload?: any;
    /** Target configuration before update (used to send push notifications only to newly added roles/targets on edit) */
    previousAnnouncement?: {
        targetType: number;
        targetOwner?: boolean;
        roleCodes: string[];
        roleIds: mongoose.Types.ObjectId[];
        companyId: mongoose.Types.ObjectId | null;
        createdByType: number;
    };
}) {
    try {
        const announcementId = announcement._id;
        const titleText = announcement.title?.en || "New Announcement";

        const recipientIds = await getAnnouncementRecipientIds(announcement);
        if (!recipientIds.length) return;

        const senderIdStr = senderId.toString();
        const recipientIdStrings = recipientIds
            .filter((id) => id.toString() !== senderIdStr)
            .map((id) => id.toString());

        // ── Real-time socket event for all actions (Instant) ─────────────────────
        // Include sender (owner) in socket notification so they receive updates
        const socketRecipientIds = recipientIds.map((id) => id.toString());
        const { emitAnnouncementUpdate } = await import("./socketHelper");
        await emitAnnouncementUpdate({
            action,
            recipientIds: socketRecipientIds,
            announcement: announcementPayload ?? {
                _id: announcementId,
                title: announcement.title,
            },
        });

        if (!recipientIdStrings.length) return;

        // ── Push notification + in-app ──────────────────────────────────────────
        let pushRecipientIds: string[] = [];

        if (action === "created") {
            pushRecipientIds = recipientIdStrings;
        } else if (action === "updated" && previousAnnouncement) {
            const prevRecipientIds = await getAnnouncementRecipientIds(previousAnnouncement);
            const prevRecipientIdSet = new Set(prevRecipientIds.map((id) => id.toString()));

            // Only notify users who were NOT recipients in the previous target configuration (i.e. newly added roles)
            pushRecipientIds = recipientIdStrings.filter((id) => !prevRecipientIdSet.has(id));
        }

        if (pushRecipientIds.length > 0) {
            Promise.all(
                pushRecipientIds.map((recipientId) =>
                    sendNotification({
                        senderId,
                        recipientId,
                        notificationType: NotificationType.ANNOUNCEMENT_CREATED,
                        message: titleText,
                        announcementId,
                    }).catch((err) => console.error("Error sending push notification item:", err))
                )
            );
        }
    } catch (error) {
        console.error("Error sending announcement notifications:", error);
    }
}

export async function sendPolicyNotifications({
    policy,
    senderId,
    senderType,
    action = "created",
    policyPayload,
    previousPolicy,
}: {
    policy: {
        _id: mongoose.Types.ObjectId | string;
        targetType: number;
        targetOwner?: boolean;
        roleCodes: string[];
        roleIds: mongoose.Types.ObjectId[];
        companyId: mongoose.Types.ObjectId | null;
        createdByType: number;
        title: { en: string };
    };
    senderId: mongoose.Types.ObjectId | string;
    senderType: number;
    action?: "created" | "updated" | "deleted" | "statusChanged";
    policyPayload?: any;
    previousPolicy?: {
        targetType: number;
        targetOwner?: boolean;
        roleCodes: string[];
        roleIds: mongoose.Types.ObjectId[];
        companyId: mongoose.Types.ObjectId | null;
        createdByType: number;
    };
}) {
    try {
        const policyId = policy._id;
        const titleText = policy.title?.en || "New Policy";

        // Reuse the same recipient resolution logic as announcements
        const recipientIds = await getAnnouncementRecipientIds(policy);
        if (!recipientIds.length) return;

        const senderIdStr = senderId.toString();
        const recipientIdStrings = recipientIds
            .filter((id) => id.toString() !== senderIdStr)
            .map((id) => id.toString());

        if (!recipientIdStrings.length) return;

        // ── Push notification + in-app ─────────────────────────────────────────
        let pushRecipientIds: string[] = [];

        if (action === "created") {
            pushRecipientIds = recipientIdStrings;
        } else if (action === "updated" && previousPolicy) {
            const prevRecipientIds = await getAnnouncementRecipientIds(previousPolicy);
            const prevRecipientIdSet = new Set(prevRecipientIds.map((id) => id.toString()));
            pushRecipientIds = recipientIdStrings.filter((id) => !prevRecipientIdSet.has(id));
        }

        if (pushRecipientIds.length > 0) {
            Promise.all(
                pushRecipientIds.map((recipientId) =>
                    sendNotification({
                        senderId,
                        recipientId,
                        notificationType: NotificationType.POLICY_CREATED,
                        message: titleText,
                        policyId,
                    }).catch((err) => console.error("Error sending policy push notification:", err))
                )
            );
        }
    } catch (error) {
        console.error("Error sending policy notifications:", error);
    }
}