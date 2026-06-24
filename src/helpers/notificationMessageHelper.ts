"use client";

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
    if (text.includes("cancelled") && text.includes("leave request")) return NotificationType.LEAVE_CANCELLED;
    if (text.includes("pending leave request")) return NotificationType.LEAVE_PENDING_REMINDER;
    if (text.includes("updated an approved leave")) return NotificationType.LEAVE_EDITED_REPLACEMENT;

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

function resolveLeaveGuardName(notification: Record<string, unknown>): string {
    const leave = notification?.leaves as { guard?: { name?: string }; userId?: { name?: string } } | undefined;
    return leave?.guard?.name?.trim() || leave?.userId?.name?.trim() || "";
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
    if (!notification) return "";

    const senderName = (notification?.sender as { name?: string } | undefined)?.name || "Someone";

    switch (resolveNotificationTypes(notification)) {
        case NotificationType.ATTENDANCE_APPROVAL_REQUEST: {
            const approvalType = resolveAttendanceApprovalType(notification);
            if (isCheckOutApprovalType(approvalType)) {
                return translateNotification("notification.attendanceApprovalRequestEarlyCheckOut", { sender: senderName }, lng);
            }
            return translateNotification("notification.attendanceApprovalRequestLateCheckIn", { sender: senderName }, lng);
        }

        case NotificationType.ATTENDANCE_APPROVAL_GRANTED: {
            const approvalType = resolveAttendanceApprovalType(notification);
            if (isCheckOutApprovalType(approvalType)) {
                return translateNotification("notification.attendanceApprovalGrantedEarlyCheckOut", { sender: senderName }, lng);
            }
            return translateNotification("notification.attendanceApprovalGrantedLateCheckIn", { sender: senderName }, lng);
        }

        case NotificationType.MANUAL_ENTRY_REQUEST: {
            const guardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(lng, notification);
            if (guardName && actionSummary) {
                return translateNotification("notification.manualEntryRequestDetailed", { guardName, actionSummary }, lng);
            }
            return translateNotification("notification.manualEntryRequest", { sender: senderName }, lng);
        }

        case NotificationType.MANUAL_ENTRY_APPROVED: {
            const guardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(lng, notification);
            if (guardName && actionSummary) {
                return translateNotification(
                    "notification.manualEntryApprovedDetailed",
                    { guardName, actionSummary, sender: senderName },
                    lng
                );
            }
            return translateNotification("notification.manualEntryApproved", { sender: senderName }, lng);
        }

        case NotificationType.MANUAL_ENTRY_REJECTED: {
            const guardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(lng, notification);
            const req = notification?.manualEntryRequest as { rejectionReason?: string } | undefined;
            const reason = req?.rejectionReason?.trim();
            const reasonSuffix = reason
                ? translateNotification("notification.manualEntryRejectedReasonSuffix", { reason }, lng)
                : "";

            if (guardName && actionSummary) {
                return translateNotification(
                    "notification.manualEntryRejectedDetailed",
                    { guardName, actionSummary, sender: senderName, reasonSuffix },
                    lng
                );
            }
            return translateNotification("notification.manualEntryRejected", { sender: senderName, reasonSuffix }, lng);
        }

        case NotificationType.LEAVE_APPLIED: {
            const totalDays = resolveLeaveTotalDays(notification);
            if (Number(userType) === UserType.SITES) {
                return translateNotification("notification.leaveApplied.site", { sender: senderName, days: totalDays }, lng);
            }
            return translateNotification("notification.leaveApplied.guard", { sender: senderName, days: totalDays }, lng);
        }

        case NotificationType.LEAVE_APPLIED_ON_BEHALF: {
            const totalDays = resolveLeaveTotalDays(notification);
            const appliedForName = resolveLeaveGuardName(notification) || "a user";
            const isSiteUser = Number(userType) === UserType.SITES;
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
            const guardName = resolveLeaveGuardName(notification) || senderName;
            const leave = notification?.leaves as { approvedBy?: { name?: string } } | undefined;
            return translateNotification(
                "notification.leaveApproved",
                { guard: guardName, approver: leave?.approvedBy?.name || senderName },
                lng
            );
        }

        case NotificationType.REJECT_LEAVE: {
            const guardName = resolveLeaveGuardName(notification) || senderName;
            const leave = notification?.leaves as { approvedBy?: { name?: string } } | undefined;
            return translateNotification(
                "notification.leaveRejected",
                { guard: guardName, approver: leave?.approvedBy?.name || senderName },
                lng
            );
        }

        case NotificationType.LEAVE_PENDING_REMINDER: {
            const guardName = resolveLeaveGuardName(notification) || senderName;
            return translateNotification(
                "notification.leavePendingReminder",
                { guard: guardName, days: resolveLeaveTotalDays(notification) },
                lng
            );
        }

        case NotificationType.LEAVE_CANCELLED: {
            const guardName = resolveLeaveGuardName(notification);
            if (Number(userType) === UserType.GUARD) {
                return translateNotification("notification.leaveCancelledYou", { sender: senderName }, lng);
            }
            return translateNotification(
                "notification.leaveCancelledOther",
                { sender: senderName, guard: guardName || translateNotification("leave.user_name", undefined, lng) },
                lng
            );
        }

        case NotificationType.LEAVE_EDITED_REPLACEMENT: {
            const guardName = resolveLeaveGuardName(notification) || senderName;
            return translateNotification(
                "notification.leaveEditedReplacement",
                { guard: guardName, days: resolveLeaveTotalDays(notification) },
                lng
            );
        }

        default:
            return "";
    }
}
