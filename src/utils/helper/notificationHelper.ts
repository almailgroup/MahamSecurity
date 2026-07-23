import { PushToken } from "../../models/pushTokenModel";
import { Notification } from "../../models/notificationModel";
import { AttendanceApprovalType, ManualEntryRequestStatus, NotificationType, UserType } from "../../utils/enum";
import notification from "../firebase/firebaseConfig";
import { emitNotificationToUser } from "./socketHelper";
import {
    ComplainNotificationOptions,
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
                        localField: "siteId",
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
    const newData = data?.toObject?.() ?? data;
    const formattedData = flattenAndStringify(newData);
    const message = {
        notification: {
            title: title,
            body: body,
        },
        apns,
        android,
        data: formattedData,
        topic: userId.toString(),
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
    if (pushTokens.length > 0) await unsubscribeNotificationTopic(pushTokens, userId);
    await PushToken.deleteMany({ userId: userId });
}

// Delete and UnSubscribe Notification Topic
export async function deleteAndUnsubscribeNotifcation(userId: any, deviceId: string) {
    const findData = await PushToken.find({ userId: userId, deviceId });
    const pushTokens = findData.map((data) => data.pushToken);
    if (pushTokens.length > 0) await unsubscribeNotificationTopic(pushTokens, userId);
    await PushToken.deleteMany({ userId: userId, deviceId });
}

// Create and Subscribe Notification Topic
export async function createAndSubscribeNotification(userId: any, pushToken: string, deviceId: string) {
    await PushToken.deleteMany({ userId, deviceId });
    await PushToken.create({ userId, pushToken, deviceId });
    await subscribeNotificationTopic([pushToken], userId);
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
                            localField: "siteId",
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
                            localField: "siteId",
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
    [UserType.SUPERVISOR]: ["leave_list"],
};

const SUPERVISOR_ATTENDANCE_MODULE_PERMISSIONS = {
    [UserType.SUPERVISOR]: ["attendance_list"],
};

const SUPERVISOR_PENALTY_MODULE_PERMISSIONS = {
    [UserType.SUPERVISOR]: ["penalty_list"],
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
        userType: UserType.SUPERVISOR,
        isDeleted: 0,
    }).select("_id");

    for (const supervisor of supervisors) {
        const supervisorId = supervisor._id.toString();
        if (supervisorId === notificationPayload.senderId?.toString()) {
            continue;
        }
        const hasPermission = await isPermission(
            supervisorId,
            UserType.SUPERVISOR,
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
}: LeaveNotificationOptions) => {
    try {
        const baseNotification = {
            senderId: senderId,
            leaveId: leave._id,
            notificationType:
                createdByType === UserType.GUARD ? NotificationType.LEAVE_APPLIED : NotificationType.LEAVE_APPLIED_ON_BEHALF,
        };

        const leaveDateStrings = (leave.leaveDate || []).map((ld: any) => ld.date);

        // Send to site
        const schedules = await Scheduling.find({
            guardId: guard._id,
            isDeleted: 0,
            isCancel: 1,
        }).select("siteId fromDate toDate");

        const notifiedSiteIds = new Set<string>();

        for (const schedule of schedules) {
            const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
            const scheduleTo = moment(schedule.toDate).endOf("day").utc();

            for (const leaveDateStr of leaveDateStrings) {
                const leaveDay = moment(leaveDateStr, "YYYY-MM-DD").startOf("day").utc();

                if (leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) {
                    const siteIdStr = String(schedule.siteId);
                    if (!notifiedSiteIds.has(siteIdStr)) {
                        await sendNotification({
                            ...baseNotification,
                            recipientId: schedule.siteId,
                        });
                        notifiedSiteIds.add(siteIdStr);
                    }
                }
            }
        }

        // Handle based on creator type
        if (createdByType === UserType.GUARD) {
            await sendNotificationToCompanyAndSupervisors(companyId, baseNotification, "leave");
        } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(createdByType)) {
            // Company/Supervisor applied → Notify the guard
            await sendNotification({
                ...baseNotification,
                recipientId: guard._id,
            });
        } else if (createdByType === UserType.SITES) {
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
            guardId: guard._id,
            isDeleted: 0,
            isCancel: 1,
        }).select("siteId fromDate toDate");

        const notifiedSiteIds = new Set<string>();

        for (const schedule of schedules) {
            const scheduleFrom = moment(schedule.fromDate).startOf("day").utc();
            const scheduleTo = moment(schedule.toDate).endOf("day").utc();

            for (const leaveDateStr of leaveDateStrings) {
                const leaveDay = moment(leaveDateStr, "YYYY-MM-DD").startOf("day").utc();

                if (leaveDay.isBetween(scheduleFrom, scheduleTo, undefined, "[]")) {
                    const siteIdStr = String(schedule.siteId);
                    if (!notifiedSiteIds.has(siteIdStr)) {
                        await sendNotification({
                            ...baseNotification,
                            recipientId: schedule.siteId,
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
}: {
    guardId: mongoose.Types.ObjectId | string;
    siteId: mongoose.Types.ObjectId | string;
    companyId: mongoose.Types.ObjectId | string;
    senderId: mongoose.Types.ObjectId | string;
    attendanceId: mongoose.Types.ObjectId | string;
    schedulingId: mongoose.Types.ObjectId | string;
    approvalType: AttendanceApprovalType;
}) {
    const base = {
        senderId,
        notificationType: NotificationType.ATTENDANCE_APPROVAL_REQUEST,
        attendanceId,
        schedulingId,
        approvalType,
    };

    await sendNotification({ ...base, recipientId: siteId });
    await sendNotificationToCompanyAndSupervisors(companyId, base, "attendance");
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
    siteId: mongoose.Types.ObjectId | string;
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
        recipientId: request.siteId,
        notificationType: NotificationType.MANUAL_ENTRY_APPROVED,
        manualEntryRequestId: request._id,
        schedulingId: request.schedulingId,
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
        recipientId: request.siteId,
        notificationType: NotificationType.MANUAL_ENTRY_REJECTED,
        manualEntryRequestId: request._id,
        schedulingId: request.schedulingId,
        message: `Manual entry request for ${resolvedGuardName} (${actionSummary}) has been rejected by ${approver?.name || "Company"}.${reasonSuffix}`,
    });
}
