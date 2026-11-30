"use client";

import moment from "moment";
import {
    AttendanceApprovalType,
    NotificationType,
    UserType,
} from "@/actions/clientCommon";
import { formatManualEntryActionSummary } from "@/helpers/manualEntryShiftHelper";
import { LeaveDurationType } from "@/helpers/leaveDurationHelper";
import { normalizeAppLanguage } from "@/i18n/settings";
import i18next from "i18next";

const TRANSLATION_NS = "translation";

export function translateNotification(
    key: string,
    options?: Record<string, unknown>,
    lng?: string
): string {
    const language = normalizeAppLanguage(lng || i18next.resolvedLanguage);
    return i18next.t(key, {
        ns: TRANSLATION_NS,
        lng: language,
        ...options,
    });
}

function inferNotificationTypeFromMessage(message: string): number | null {
    const text = message.toLowerCase();
    if (!text) return null;

    if (text.includes("submitted a leave request") || text.includes("applied leave on")) {
        return text.includes("behalf")
            ? NotificationType.LEAVE_APPLIED_ON_BEHALF
            : NotificationType.LEAVE_APPLIED;
    }
    if (text.includes("leave has been approved")) return NotificationType.APPROVE_LEAVE;
    if (text.includes("leave has been rejected")) return NotificationType.REJECT_LEAVE;
    if (text.includes("leave has been cancelled")) return NotificationType.CANCEL_LEAVE;
    if (text.includes("pending leave request")) return NotificationType.LEAVE_PENDING_REMINDER;
    if (text.includes("leave request") && text.includes("escalated")) {
        return NotificationType.LEAVE_ESCALATED;
    }
    if (
        (text.includes("attendance") || text.includes("check-in") || text.includes("check-out")) &&
        text.includes("escalated")
    ) {
        return NotificationType.ATTENDANCE_APPROVAL_ESCALATED;
    }
    if (text.includes("requested account deletion")) return NotificationType.ACCOUNT_DELETE_REQUEST;
    if (text.includes("account deletion request has been approved")) return NotificationType.ACCOUNT_DELETE_APPROVED;
    if (text.includes("account deletion request was rejected")) return NotificationType.ACCOUNT_DELETE_REJECTED;
    if (text.includes("account deletion request") && text.includes("escalated")) {
        return NotificationType.ACCOUNT_DELETE_ESCALATED;
    }

    return null;
}

export function resolveNotificationTypes(notification: Record<string, unknown> | null | undefined): number {
    if (!notification) return NaN;

    const raw = notification.notificationType ?? notification.type;
    if (raw != null && raw !== "") {
        const asNumber = Number(raw);
        if (!Number.isNaN(asNumber)) return asNumber;
    }

    const message = String(notification.message ?? "");
    const inferred = inferNotificationTypeFromMessage(message);
    return inferred ?? NaN;
}

function isCheckOutApprovalType(type?: number | null): boolean {
    return type === AttendanceApprovalType.EARLY_CHECK_OUT;
}

function buildManualEntryActionSummaryFromNotification(
    lng: string | undefined,
    notification: Record<string, unknown>
): string {
    const req = notification?.manualEntryRequest as Record<string, unknown> | undefined;
    if (!req) return "";

    const notificationType = resolveNotificationTypes(notification);
    const isApplied = notificationType === NotificationType.MANUAL_ENTRY_APPROVED;
    const isRejected = notificationType === NotificationType.MANUAL_ENTRY_REJECTED;

    const actionType = isApplied
        ? (req.appliedActionType as number | null | undefined) ?? (req.actionType as number | null | undefined)
        : (req.actionType as number | null | undefined);

    const checkInTime = isApplied
        ? (req.appliedCheckInTime as string | null | undefined) ?? (req.checkInTime as string | null | undefined)
        : (req.checkInTime as string | null | undefined);

    const checkOutTime = isApplied
        ? (req.appliedCheckOutTime as string | null | undefined) ?? (req.checkOutTime as string | null | undefined)
        : (req.checkOutTime as string | null | undefined);

    const penaltyAmount = isApplied
        ? (req.appliedPenaltyAmount as number | null | undefined) ?? (req.penaltyAmount as number | null | undefined)
        : (req.penaltyAmount as number | null | undefined);

    const manualEntryT = (key: string) => translateNotification(key, undefined, lng);

    return formatManualEntryActionSummary(manualEntryT, actionType, {
        checkInTime,
        checkOutTime,
        penaltyAmount,
    });
}

function resolveManualEntryGuardName(notification: Record<string, unknown>): string {
    const req = notification?.manualEntryRequest as { guard?: { name?: string } } | undefined;
    return req?.guard?.name?.trim() || "";
}

function resolveAttendanceApprovalType(notification: Record<string, unknown>): number | undefined {
    const approval = notification?.attendanceApproval as { type?: number } | undefined;
    if (approval?.type != null) return approval.type;
    return undefined;
}

function resolveEntityId(value: unknown): string {
    if (value == null) return "";
    if (typeof value === "string" || typeof value === "number") return String(value);
    if (typeof value === "object") {
        const obj = value as { _id?: unknown; id?: unknown };
        if (obj._id != null) return String(obj._id);
        if (obj.id != null) return String(obj.id);
    }
    return "";
}

function resolveLeaveGuardName(notification: Record<string, unknown>): string {
    const leave = notification?.leaves as { guard?: { name?: string }; userId?: { name?: string } } | undefined;
    return leave?.guard?.name?.trim() || leave?.userId?.name?.trim() || "";
}

/** True when this notification is for the leave applicant (show "Your leave…"). */
function isOwnLeaveNotification(
    notification: Record<string, unknown>,
    userType?: UserType
): boolean {
    const leave = notification?.leaves as { userId?: unknown } | undefined;
    const leaveSubjectId = resolveEntityId(leave?.userId);
    const recipientId = resolveEntityId(notification?.userId);
    if (leaveSubjectId && recipientId && leaveSubjectId === recipientId) {
        return true;
    }
    // Fallback for payloads without populated leave.userId
    return (
        Number(userType) === UserType.GUARD ||
        Number(userType) === UserType.SITE_SUPERVISOR
    );
}

export function resolveLeaveTotalDays(notification: Record<string, unknown>): number {
    const leave = notification?.leaves as {
        totalDays?: number;
        leaveDate?: Array<{ durationType?: number }>;
    } | undefined;

    if (leave?.totalDays != null && !Number.isNaN(Number(leave.totalDays))) {
        return Number(leave.totalDays);
    }

    const leaveDate = leave?.leaveDate;
    if (!leaveDate?.length) return 0;

    let totalDays = 0;
    for (const entry of leaveDate) {
        switch (entry.durationType) {
            case LeaveDurationType.FIRST_HALF:
            case LeaveDurationType.SECOND_HALF:
                totalDays += 0.5;
                break;
            case LeaveDurationType.FULL_DAY:
                totalDays += 1;
                break;
        }
    }
    return totalDays;
}

export function getNotificationDescription(
    notification: Record<string, unknown> | null | undefined,
    userType?: UserType,
    lng?: string
): string {
    return resolveNotificationDescription(notification, userType, lng);
}

const taskStatusMap: Record<number, string> = {
    1: "Pending",
    2: "In Progress",
    3: "Completed",
    4: "Canceled",
};

const complainStatusMap: Record<number, string> = {
    1: "Pending",
    2: "In Progress",
    3: "Resolved",
    4: "Escalated",
};

function getIncidentReportData(notification: Record<string, unknown>) {
    return (
        notification?.incidentReports ||
        notification?.incidentReportDetails ||
        notification?.incidentReport ||
        null
    );
}

function storedContentsMessage(
    notification: Record<string, unknown>,
    lng: string | undefined,
    fallback: string
): string {
    const uiLang = normalizeAppLanguage(lng);
    const contentsRaw = notification?.contents as
        | Record<string, { title?: string; description?: string }>
        | Map<string, { title?: string; description?: string }>
        | undefined;
    const contents =
        contentsRaw instanceof Map
            ? Object.fromEntries(contentsRaw.entries())
            : contentsRaw && typeof contentsRaw === "object"
              ? contentsRaw
              : undefined;
    const localized =
        contents?.[uiLang] ||
        contents?.en ||
        (contents ? Object.values(contents).find((item) => item?.title || item?.description) : undefined);
    const title = String(localized?.title ?? "").trim();
    const description = String(localized?.description ?? fallback ?? "").trim();
    if (title && description) return `${title}: ${description}`;
    return description || title || fallback;
}

export function resolveNotificationDescription(
    notification: Record<string, unknown> | null | undefined,
    userType?: UserType,
    lng?: string
): string {
    if (!notification) return "";

    const senderName = (notification?.sender as { name?: string } | undefined)?.name || "Someone";
    const taskTitle =
        (notification?.scheduledTask as { task?: { title?: string } } | undefined)?.task?.title || "Unnamed Task";
    const taskDescription =
        (notification?.scheduledTask as { task?: { description?: string } } | undefined)?.task?.description ||
        "Unnamed Task";
    const guardName =
        (notification?.scheduledTask as { guard?: { name?: string }, site?: { name?: string } } | undefined)?.guard?.name ||
        (notification?.scheduledTask as { guard?: { name?: string }, site?: { name?: string } } | undefined)?.site?.name ||
        resolveLeaveGuardName(notification) ||
        "Unknown";
    const message = String(notification?.message ?? "");
    const notificationType = resolveNotificationTypes(notification);

    switch (notificationType) {
        case NotificationType.SOS_NOTIFICATION: {
            const address =
                (notification?.address as { fullAddress?: string } | undefined)?.fullAddress || "Unknown location";
            return translateNotification("notification.sos", { sender: senderName, message, location: address }, lng);
        }

        case NotificationType.TASK_SCHEDULED: {
            const schedulingDate = moment(
                (notification?.scheduledTask as { startDate?: string } | undefined)?.startDate
            ).format("DD-MM-YYYY");
            return translateNotification(
                "notification.taskScheduled",
                { sender: senderName, title: taskTitle, guard: guardName, description: taskDescription, date: schedulingDate },
                lng
            );
        }

        case NotificationType.TASK_STATUS_UPDATE: {
            const statusCode =
                (notification?.taskStatus as number | undefined) ||
                (notification?.scheduledTask as { status?: number } | undefined)?.status;
            const statusText = taskStatusMap[statusCode ?? 0] || "Updated";
            const updatedBy = senderName !== "Someone" ? senderName : guardName;
            return translateNotification(
                "notification.taskUpdated",
                { title: taskTitle, status: statusText, guard: updatedBy },
                lng
            );
        }

        case NotificationType.TASK_APPROVED: {
            return translateNotification(
                "notification.taskApproved",
                { title: taskTitle, sender: senderName },
                lng
            );
        }

        case NotificationType.TASK_RESCHEDULED: {
            return translateNotification(
                "notification.taskRescheduledDetailed",
                { taskTitle: taskTitle, sender: senderName },
                lng
            );
        }

        case NotificationType.SCHEDULING_CREATED: {
            const sched = notification?.schedulings as { fromDate?: string; toDate?: string; guard?: { name?: string } } | undefined;
            const fromDate = sched?.fromDate ? moment(sched.fromDate).format("DD MMM YYYY") : "";
            const toDate = sched?.toDate ? moment(sched.toDate).format("DD MMM YYYY") : "";
            return translateNotification(
                "notification.scheduling",
                { guard: sched?.guard?.name || "An employee", from: fromDate, to: toDate },
                lng
            );
        }

        case NotificationType.COMPLAIN: {
            return translateNotification(
                "notification.complain",
                { sender: senderName, subject: (notification?.complains as { subject?: string } | undefined)?.subject || "a complaint" },
                lng
            );
        }

        case NotificationType.COMPLAIN_STATUS_UPDATE: {
            const statusCode =
                (notification?.complainStatus as number | undefined) ||
                (notification?.complains as { status?: number } | undefined)?.status;
            const statusText = complainStatusMap[statusCode ?? 0] || "Pending";
            return translateNotification(
                "notification.complainStatus",
                {
                    subject: (notification?.complains as { subject?: string } | undefined)?.subject || "",
                    status: statusText,
                    sender: senderName,
                },
                lng
            );
        }

        case NotificationType.SUPPORT_TICKET_CREATED: {
            return translateNotification(
                "notification.ticketCreated",
                {
                    sender: senderName,
                    subject: (notification?.supportTicketDetails as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.SUPPORT_TICKET_REPLY: {
            return translateNotification(
                "notification.ticketReply",
                {
                    sender: senderName,
                    subject: (notification?.supportTicketDetails as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.SUPPORT_TICKET_CLOSED: {
            return translateNotification(
                "notification.ticketClosed",
                {
                    sender: senderName,
                    subject: (notification?.supportTicketDetails as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.SUPPORT_TICKET_ASSIGNED: {
            return translateNotification(
                "notification.ticketAssigned",
                {
                    sender: senderName,
                    subject: (notification?.supportTicketDetails as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.SUPPORT_TICKET_ESCALATED: {
            return translateNotification(
                "notification.ticketEscalated",
                {
                    sender: senderName,
                    subject: (notification?.supportTicketDetails as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.SUPPORT_TICKET_REMINDER: {
            return translateNotification(
                "notification.ticketReminder",
                {
                    sender: senderName,
                    subject: (notification?.supportTicketDetails as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.COMPLAIN_ESCALATED: {
            return translateNotification(
                "notification.complainEscalated",
                {
                    sender: senderName,
                    subject: (notification?.complains as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.SELFIE_REMINDER: {
            return translateNotification("notification.selfieReminder", { sender: senderName }, lng);
        }

        case NotificationType.SELFIE_REMINDER_WARNING: {
            return translateNotification(
                "notification.selfieReminderWarning",
                { sender: senderName },
                lng
            );
        }

        case NotificationType.SELFIE_REMINDER_NEEDS_REVIEW: {
            return translateNotification(
                "notification.selfieReminderNeedsReview",
                { sender: senderName },
                lng
            );
        }

        case NotificationType.SELFIE_REMINDER_ESCALATED: {
            return translateNotification(
                "notification.selfieReminderEscalated",
                { sender: senderName },
                lng
            );
        }

        case NotificationType.COMPLAIN_REPLY: {
            return translateNotification(
                "notification.complainReply",
                {
                    sender: senderName,
                    subject: (notification?.complains as { subject?: string } | undefined)?.subject || "",
                },
                lng
            );
        }

        case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE: {
            const statusCode =
                (notification?.complainStatus as number | undefined) ||
                (notification?.complains as { status?: number } | undefined)?.status;
            const statusText = complainStatusMap[statusCode ?? 0] || "Updated";
            return translateNotification(
                "notification.complainReplyAndStatus",
                {
                    sender: senderName,
                    subject: (notification?.complains as { subject?: string } | undefined)?.subject || "",
                    status: statusText,
                },
                lng
            );
        }

        case NotificationType.COMPLAIN_ASSIGNED: {
            return translateNotification(
                "notification.complainAssigned",
                { subject: (notification?.complains as { subject?: string } | undefined)?.subject || "" },
                lng
            );
        }

        case NotificationType.COMPLAIN_REMINDER: {
            return translateNotification(
                "notification.complainReminder",
                { subject: (notification?.complains as { subject?: string } | undefined)?.subject || "" },
                lng
            );
        }

        case NotificationType.SOS_RESPONSE: {
            const defaultText = `${senderName} replied to your SOS: ${message}`;
            const translatedText = translateNotification(
                "notification.sosResponse",
                { sender: senderName, message },
                lng
            );
            return translatedText !== "notification.sosResponse" ? translatedText : defaultText;
        }

        case NotificationType.PROFILE_UPDATE_REQUESTED: {
            if (notification?.senderType === UserType.GUARD) {
                return translateNotification("notification.profileUpdateRequestedGuard", { guard: senderName }, lng);
            }
            if (notification?.senderType === UserType.SITE_MANAGEMENT) {
                const guard = (notification?.guardDetails as { name?: string } | undefined)?.name || "Employee";
                return translateNotification("notification.profileUpdateRequestedSite", { guard }, lng);
            }
            return message;
        }

        case NotificationType.PROFILE_UPDATE_APPROVED:
        case NotificationType.PROFILE_UPDATE_REJECTED:
            return message;

        case NotificationType.PROFILE_UPDATE_ESCALATED: {
            const guard = (notification?.guardDetails as { name?: string } | undefined)?.name || "Employee";
            return translateNotification("notification.profileUpdateEscalated", { guard }, lng);
        }

        case NotificationType.INCIDENT_REPORT_CREATED: {
            const report = getIncidentReportData(notification) as { title?: string; subject?: string } | null;
            return translateNotification(
                "notification.incidentReportCreated",
                { sender: senderName, title: report?.title || report?.subject || "" },
                lng
            );
        }

        case NotificationType.INCIDENT_REPORT_SITE_RESPONSE: {
            const report = getIncidentReportData(notification) as { title?: string; subject?: string } | null;
            return translateNotification(
                "notification.incidentReportSiteResponse",
                { sender: senderName, title: report?.title || report?.subject || "" },
                lng
            );
        }

        case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE: {
            const report = getIncidentReportData(notification) as { title?: string; subject?: string } | null;
            return translateNotification(
                "notification.incidentReportCompanyResponse",
                { sender: senderName, title: report?.title || report?.subject || "" },
                lng
            );
        }

        case NotificationType.ATTENDANCE_APPROVAL_REQUEST: {
            const approvalType = resolveAttendanceApprovalType(notification);
            if (isCheckOutApprovalType(approvalType)) {
                return translateNotification("notification.attendanceApprovalRequestEarlyCheckOut", { sender: senderName }, lng);
            }
            return translateNotification("notification.attendanceApprovalRequestLateCheckIn", { sender: senderName }, lng);
        }

        case NotificationType.ATTENDANCE_APPROVAL_ESCALATED: {
            const approvalType = resolveAttendanceApprovalType(notification);
            if (isCheckOutApprovalType(approvalType)) {
                return translateNotification(
                    "notification.attendanceApprovalEscalatedEarlyCheckOut",
                    { sender: senderName },
                    lng
                );
            }
            return translateNotification(
                "notification.attendanceApprovalEscalatedLateCheckIn",
                { sender: senderName },
                lng
            );
        }

        case NotificationType.ATTENDANCE_APPROVAL_GRANTED: {
            const approvalType = resolveAttendanceApprovalType(notification);
            if (isCheckOutApprovalType(approvalType)) {
                return translateNotification("notification.attendanceApprovalGrantedEarlyCheckOut", { sender: senderName }, lng);
            }
            return translateNotification("notification.attendanceApprovalGrantedLateCheckIn", { sender: senderName }, lng);
        }

        case NotificationType.ATTENDANCE_APPROVAL_REJECTED: {
            const approvalType = resolveAttendanceApprovalType(notification);
            const reason = String(notification?.rejectionReason ?? "").trim();
            const reasonSuffix = reason
                ? translateNotification("notification.attendanceApprovalRejectedReasonSuffix", { reason }, lng)
                : "";

            if (isCheckOutApprovalType(approvalType)) {
                return translateNotification(
                    "notification.attendanceApprovalRejectedEarlyCheckOut",
                    { sender: senderName, reasonSuffix },
                    lng
                );
            }
            return translateNotification(
                "notification.attendanceApprovalRejectedLateCheckIn",
                { sender: senderName, reasonSuffix },
                lng
            );
        }

        case NotificationType.MANUAL_ENTRY_REQUEST: {
            const manualGuardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(lng, notification);
            if (manualGuardName && actionSummary) {
                return translateNotification("notification.manualEntryRequestDetailed", { guardName: manualGuardName, actionSummary }, lng);
            }
            return translateNotification("notification.manualEntryRequest", { sender: senderName }, lng);
        }

        case NotificationType.MANUAL_ENTRY_APPROVED: {
            const manualGuardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(lng, notification);
            if (manualGuardName && actionSummary) {
                return translateNotification(
                    "notification.manualEntryApprovedDetailed",
                    { guardName: manualGuardName, actionSummary, sender: senderName },
                    lng
                );
            }
            return translateNotification("notification.manualEntryApproved", { sender: senderName }, lng);
        }

        case NotificationType.MANUAL_ENTRY_REJECTED: {
            const manualGuardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(lng, notification);
            const req = notification?.manualEntryRequest as { rejectionReason?: string } | undefined;
            const reason = req?.rejectionReason?.trim();
            const reasonSuffix = reason
                ? translateNotification("notification.manualEntryRejectedReasonSuffix", { reason }, lng)
                : "";

            if (manualGuardName && actionSummary) {
                return translateNotification(
                    "notification.manualEntryRejectedDetailed",
                    { guardName: manualGuardName, actionSummary, sender: senderName, reasonSuffix },
                    lng
                );
            }
            return translateNotification("notification.manualEntryRejected", { sender: senderName, reasonSuffix }, lng);
        }

        case NotificationType.LEAVE_APPLIED: {
            const totalDays = resolveLeaveTotalDays(notification);
            // Prefer leave subject name over notification sender (site approver ≠ applicant).
            const applicantName = resolveLeaveGuardName(notification) || senderName;
            if (Number(userType) === UserType.SITE_MANAGEMENT) {
                return translateNotification("notification.leaveApplied.site", { sender: applicantName, days: totalDays }, lng);
            }
            return translateNotification("notification.leaveApplied.guard", { sender: applicantName, days: totalDays }, lng);
        }

        case NotificationType.LEAVE_APPLIED_ON_BEHALF: {
            const totalDays = resolveLeaveTotalDays(notification);
            const appliedForName = resolveLeaveGuardName(notification) || "a user";
            const isSiteUser = Number(userType) === UserType.SITE_MANAGEMENT;
            const titleKey = isSiteUser
                ? "notification.leaveOnBehalf.title.site"
                : "notification.leaveOnBehalf.title.guard";
            const bodyKey = isSiteUser ? "notification.leaveOnBehalf.site" : "notification.leaveOnBehalf.guard";
            return `${translateNotification(titleKey, undefined, lng)}: ${translateNotification(bodyKey, {
                sender: senderName,
                guard: appliedForName,
                days: totalDays,
            }, lng)}`;
        }

        case NotificationType.APPROVE_LEAVE: {
            const leaveGuardName = resolveLeaveGuardName(notification) || senderName;
            const leave = notification?.leaves as { approvedBy?: { name?: string } } | undefined;
            const isOwnLeave = isOwnLeaveNotification(notification, userType);
            return translateNotification(
                isOwnLeave ? "notification.leaveApprovedYou" : "notification.leaveApproved",
                { guard: leaveGuardName, approver: leave?.approvedBy?.name || senderName },
                lng
            );
        }

        case NotificationType.REJECT_LEAVE: {
            const leaveGuardName = resolveLeaveGuardName(notification) || senderName;
            const leave = notification?.leaves as { approvedBy?: { name?: string } } | undefined;
            const isOwnLeave = isOwnLeaveNotification(notification, userType);
            return translateNotification(
                isOwnLeave ? "notification.leaveRejectedYou" : "notification.leaveRejected",
                { guard: leaveGuardName, approver: leave?.approvedBy?.name || senderName },
                lng
            );
        }

        case NotificationType.CANCEL_LEAVE: {
            const leaveGuardName = resolveLeaveGuardName(notification) || senderName;
            const isOwnLeave = isOwnLeaveNotification(notification, userType);
            return translateNotification(
                isOwnLeave ? "notification.leaveCancelledYouLeave" : "notification.leaveCancelled",
                { guard: leaveGuardName, canceller: senderName },
                lng
            );
        }

        case NotificationType.LEAVE_PENDING_REMINDER: {
            const leaveGuardName = resolveLeaveGuardName(notification) || senderName;
            return translateNotification(
                "notification.leavePendingReminder",
                { guard: leaveGuardName, days: resolveLeaveTotalDays(notification) },
                lng
            );
        }

        case NotificationType.LEAVE_ESCALATED: {
            const escalatedLeaveGuard =
                resolveLeaveGuardName(notification) ||
                (notification?.guardDetails as { name?: string } | undefined)?.name ||
                senderName;
            return translateNotification(
                "notification.leaveEscalated",
                { guard: escalatedLeaveGuard },
                lng
            );
        }

        case NotificationType.PENALTY_ISSUED: {
            const penaltyGuardName =
                (notification?.guardDetails as { name?: string } | undefined)?.name ||
                (notification?.guard as { name?: string } | undefined)?.name ||
                senderName;
            const penaltyAmount =
                (notification?.penalty as { sitePenaltyAmount?: number } | undefined)?.sitePenaltyAmount ??
                (notification?.sitePenaltyAmount as number | undefined);
            const amountStr = penaltyAmount != null ? String(penaltyAmount) : "";
            return translateNotification(
                "notification.penaltyIssued",
                { guard: penaltyGuardName, amount: amountStr, sender: senderName },
                lng
            );
        }

        case NotificationType.PENALTY_APPROVED: {
            const penaltyGuardName =
                (notification?.guardDetails as { name?: string } | undefined)?.name ||
                (notification?.guard as { name?: string } | undefined)?.name ||
                senderName;
            const companyAmount =
                (notification?.penalty as { companyPenaltyAmount?: number } | undefined)?.companyPenaltyAmount ??
                (notification?.companyPenaltyAmount as number | undefined);
            const amountStr = companyAmount != null ? String(companyAmount) : "";
            return translateNotification(
                "notification.penaltyApproved",
                { guard: penaltyGuardName, amount: amountStr, sender: senderName },
                lng
            );
        }

        case NotificationType.PENALTY_REJECTED: {
            const penaltyGuardName =
                (notification?.guardDetails as { name?: string } | undefined)?.name ||
                (notification?.guard as { name?: string } | undefined)?.name ||
                senderName;
            const rejectReason =
                (notification?.penalty as { rejectReason?: string } | undefined)?.rejectReason?.trim() ||
                (notification?.rejectReason as string | undefined)?.trim() ||
                "";
            const reasonSuffix = rejectReason
                ? translateNotification("notification.penaltyRejectedReasonSuffix", { reason: rejectReason }, lng)
                : "";
            return translateNotification(
                "notification.penaltyRejected",
                { guard: penaltyGuardName, sender: senderName, reasonSuffix },
                lng
            );
        }

        case NotificationType.PENALTY_REVOKED: {
            const penaltyGuardName =
                (notification?.guardDetails as { name?: string } | undefined)?.name ||
                (notification?.guard as { name?: string } | undefined)?.name ||
                senderName;
            const revokeReason =
                (notification?.penalty as { revokeReason?: string } | undefined)?.revokeReason?.trim() ||
                (notification?.rejectReason as string | undefined)?.trim() ||
                "";
            const reasonSuffix = revokeReason
                ? translateNotification("notification.penaltyRevokedReasonSuffix", { reason: revokeReason }, lng)
                : "";
            return translateNotification(
                "notification.penaltyRevoked",
                { guard: penaltyGuardName, sender: senderName, reasonSuffix },
                lng
            );
        }

        case NotificationType.ACCOUNT_DELETE_REQUEST: {
            const requestedGuardName =
                (notification?.guardDetails as { name?: string } | undefined)?.name ||
                (notification?.user as { name?: string } | undefined)?.name ||
                senderName;
            return translateNotification(
                "notification.accountDeleteRequest",
                { guard: requestedGuardName },
                lng
            );
        }

        case NotificationType.ACCOUNT_DELETE_APPROVED: {
            return translateNotification(
                "notification.accountDeleteApproved",
                { sender: senderName },
                lng
            );
        }

        case NotificationType.ACCOUNT_DELETE_REJECTED: {
            const rejectReason = (notification?.rejectReason as string | undefined)?.trim() || "";
            const reasonSuffix = rejectReason
                ? translateNotification("notification.accountDeleteRejectedReasonSuffix", { reason: rejectReason }, lng)
                : "";
            return translateNotification(
                "notification.accountDeleteRejected",
                { sender: senderName, reasonSuffix },
                lng
            );
        }

        case NotificationType.ACCOUNT_DELETE_ESCALATED: {
            const escalatedGuardName =
                (notification?.guardDetails as { name?: string } | undefined)?.name ||
                (notification?.user as { name?: string } | undefined)?.name ||
                senderName;
            return translateNotification(
                "notification.accountDeleteEscalated",
                { guard: escalatedGuardName },
                lng
            );
        }

        case NotificationType.SEND_NOTIFICATION: {
            const uiLang = normalizeAppLanguage(lng);
            const contentsRaw = notification?.contents as
                | Record<string, { title?: string; description?: string }>
                | Map<string, { title?: string; description?: string }>
                | undefined;

            const contents =
                contentsRaw instanceof Map
                    ? Object.fromEntries(contentsRaw.entries())
                    : contentsRaw && typeof contentsRaw === "object"
                      ? contentsRaw
                      : undefined;

            const localized =
                contents?.[uiLang] ||
                contents?.en ||
                (contents
                    ? Object.values(contents).find((c) => c?.title || c?.description)
                    : undefined);

            const storedTitle = String(localized?.title ?? "").trim();
            const storedMessage = String(
                localized?.description ?? notification?.message ?? message ?? ""
            ).trim();

            if (storedTitle && storedMessage) return `${storedTitle}: ${storedMessage}`;
            return storedMessage || storedTitle || message;
        }

        case NotificationType.PEER_VERIFICATION_ASSIGNED:
        case NotificationType.PEER_VERIFICATION_VERIFIED:
        case NotificationType.PEER_VERIFICATION_FAILED:
            return storedContentsMessage(notification, lng, message);

        default: {
            const report = getIncidentReportData(notification) as { title?: string; subject?: string } | null;
            if (report) {
                return translateNotification(
                    "notification.incidentReport",
                    { sender: senderName, title: report.title || report.subject || "" },
                    lng
                );
            }

            return message;
        }
    }
}
