import {
    AttendanceApprovalType,
    NotificationType,
    UserType,
} from "@/actions/clientCommon";
import { formatManualEntryActionSummary } from "@/helpers/manualEntryShiftHelper";

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

function isCheckOutApprovalType(type?: number | null): boolean {
    return type === AttendanceApprovalType.EARLY_CHECK_OUT;
}

function buildManualEntryActionSummaryFromNotification(
    t: TranslateFn,
    notification: Record<string, unknown>
): string {
    const req = notification?.manualEntryRequest as Record<string, unknown> | undefined;
    if (!req) return "";

    const notificationType = Number(notification.notificationType);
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

    return formatManualEntryActionSummary(t, actionType, {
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

export function getNotificationDescription(
    notification: Record<string, unknown> | null | undefined,
    t: TranslateFn,
    userType?: UserType
): string {
    if (!notification) return "";

    const senderName = (notification?.sender as { name?: string } | undefined)?.name || "Someone";
    const message = String(notification?.message ?? "");

    switch (Number(notification.notificationType)) {
        case NotificationType.ATTENDANCE_APPROVAL_REQUEST: {
            const approvalType = resolveAttendanceApprovalType(notification);
            if (isCheckOutApprovalType(approvalType)) {
                return t("notification.attendanceApprovalRequestEarlyCheckOut", { sender: senderName });
            }
            return t("notification.attendanceApprovalRequestLateCheckIn", { sender: senderName });
        }

        case NotificationType.ATTENDANCE_APPROVAL_GRANTED: {
            const approvalType = resolveAttendanceApprovalType(notification);
            if (isCheckOutApprovalType(approvalType)) {
                return t("notification.attendanceApprovalGrantedEarlyCheckOut", { sender: senderName });
            }
            return t("notification.attendanceApprovalGrantedLateCheckIn", { sender: senderName });
        }

        case NotificationType.MANUAL_ENTRY_REQUEST: {
            const guardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(t, notification);
            if (guardName && actionSummary) {
                return t("notification.manualEntryRequestDetailed", { guardName, actionSummary });
            }
            return t("notification.manualEntryRequest", { sender: senderName });
        }

        case NotificationType.MANUAL_ENTRY_APPROVED: {
            const guardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(t, notification);
            if (guardName && actionSummary) {
                return t("notification.manualEntryApprovedDetailed", {
                    guardName,
                    actionSummary,
                    sender: senderName,
                });
            }
            return t("notification.manualEntryApproved", { sender: senderName });
        }

        case NotificationType.MANUAL_ENTRY_REJECTED: {
            const guardName = resolveManualEntryGuardName(notification);
            const actionSummary = buildManualEntryActionSummaryFromNotification(t, notification);
            const req = notification?.manualEntryRequest as { rejectionReason?: string } | undefined;
            const reason = req?.rejectionReason?.trim();
            const reasonSuffix = reason
                ? t("notification.manualEntryRejectedReasonSuffix", { reason })
                : "";

            if (guardName && actionSummary) {
                return t("notification.manualEntryRejectedDetailed", {
                    guardName,
                    actionSummary,
                    sender: senderName,
                    reasonSuffix,
                });
            }
            return t("notification.manualEntryRejected", { sender: senderName, reasonSuffix });
        }

        default:
            return message;
    }
}
