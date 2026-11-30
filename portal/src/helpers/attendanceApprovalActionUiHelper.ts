import {
    getAttendanceApprovalDetail,
    ShiftActionConflictItem,
    ShiftActionContextPayload,
    ShiftActionHistoryGroup,
    ShiftActionHistoryItem,
} from "@/actions/attendanceApprovalAction";
import {
    AttendanceApprovalStatus,
    AttendanceRejectionActionType,
} from "@/actions/clientCommon";
import { isCheckOutApprovalType } from "@/helpers/attendanceApprovalTypeHelper";
import { getAppliedByTypeLabel } from "@/helpers/leaveApprovalStatusHelper";
import { APP_CURRENCY_SYMBOL } from "@/constants/currency";

type TranslationFn = (key: string, options?: Record<string, unknown>) => string;

export type ApprovalActionLabelInput = {
    companyStatus?: number;
    siteStatus?: number;
    status?: number;
    type?: number;
    rejectionActionType?: number | null;
    penaltyAmount?: number | null;
    siteApprovedAt?: string | Date | null;
    companyApprovedAt?: string | Date | null;
    actionLabel?: string;
};

export function formatApprovalRequestLabel(t: TranslationFn, requestNumber: number) {
    return t("attendance.approval_request_number", { number: requestNumber });
}

export function formatApprovalActorDisplay(
    t: (key: string) => string,
    name?: string | null,
    userType?: number | null
): string {
    const displayName = name?.trim() || "-";
    const role = getAppliedByTypeLabel(userType, t);
    if (!role || role === "-") return displayName;
    return `${displayName} (${role})`;
}

export function formatRejectionActionLabel(
    t: TranslationFn,
    actionType?: number | null,
    penaltyAmount?: number | null
): string {
    if (!actionType) return t("leave.pending");
    switch (Number(actionType)) {
        case AttendanceRejectionActionType.FULL_DAY_ABSENT:
            return t("attendance.approval_reject_full_day_absent");
        case AttendanceRejectionActionType.HALF_DAY_LEAVE:
            return t("attendance.approval_reject_half_day_leave");
        case AttendanceRejectionActionType.PENALTY_DEDUCTION:
            if (penaltyAmount) {
                return t("attendance.approval_action_rejected_penalty_amount", { amount: penaltyAmount });
            }
            return t("attendance.approval_action_rejected_penalty");
        case 4:
            return t("leave.rejected");
        default:
            return t("attendance.approval_action_unknown");
    }
}

export function formatApprovalActionLabel(t: TranslationFn, approval: ApprovalActionLabelInput): string {
    const companyStatus =
        approval.companyStatus ??
        (approval.status === AttendanceApprovalStatus.APPROVED ||
        approval.status === AttendanceApprovalStatus.REJECTED
            ? approval.status
            : AttendanceApprovalStatus.PENDING);

    if (companyStatus === AttendanceApprovalStatus.APPROVED) {
        return t("leave.approved");
    }
    if (companyStatus === AttendanceApprovalStatus.REJECTED) {
        if (approval.rejectionActionType != null) {
            return formatRejectionActionLabel(
                t,
                approval.rejectionActionType,
                approval.penaltyAmount
            );
        }
        if (approval.actionLabel) {
            return translateLegacyApprovalActionLabel(t, approval.actionLabel);
        }
        return t("leave.rejected");
    }
    if (approval.siteApprovedAt || approval.siteStatus === AttendanceApprovalStatus.APPROVED) {
        return t("attendance.approval_action_partially_approved");
    }
    if (isCheckOutApprovalType(approval.type)) {
        return t("attendance.approval_action_pending_early_checkout");
    }
    return t("attendance.approval_action_pending_late_checkin");
}

/** Sort existing actions by request number (Request 1, 2, 3…). */
export function sortDisplayableActionsByRequestOrder(
    actions: ShiftActionConflictItem[]
): ShiftActionConflictItem[] {
    return [...actions].sort((a, b) => (a.requestNumber ?? 0) - (b.requestNumber ?? 0));
}

export function formatDisplayApprovalActionLabel(t: TranslationFn, input: ApprovalActionLabelInput): string {
    if (
        input.rejectionActionType != null ||
        input.companyStatus != null ||
        input.siteStatus != null ||
        input.status === AttendanceApprovalStatus.APPROVED ||
        input.status === AttendanceApprovalStatus.REJECTED ||
        input.siteApprovedAt ||
        input.type != null
    ) {
        return formatApprovalActionLabel(t, input);
    }
    if (input.actionLabel) {
        return translateLegacyApprovalActionLabel(t, input.actionLabel);
    }
    return "-";
}

export function translateLegacyApprovalActionLabel(t: TranslationFn, actionLabel?: string): string {
    if (!actionLabel) return "-";
    const penaltyMatch = actionLabel.match(
        new RegExp(`^Rejected \\+ Penalty (?:₹|${APP_CURRENCY_SYMBOL}\\s*)(.+)$`)
    );
    if (penaltyMatch) {
        return t("attendance.approval_action_rejected_penalty_amount", { amount: penaltyMatch[1] });
    }
    const legacyMap: Record<string, string> = {
        Absent: "attendance.approval_reject_full_day_absent",
        "Half Day": "attendance.approval_reject_half_day_leave",
        Rejected: "leave.rejected",
        Approved: "leave.approved",
        Pending: "leave.pending",
        "Rejected + Penalty": "attendance.approval_action_rejected_penalty",
        "Partially Approved": "attendance.approval_action_partially_approved",
        "Pending Early Check-out": "attendance.approval_action_pending_early_checkout",
        "Pending Late Check-in": "attendance.approval_action_pending_late_checkin",
        Unknown: "attendance.approval_action_unknown",
        Revoked: "attendance.approval_action_revoked",
        "—": "—",
    };
    const key = legacyMap[actionLabel];
    return key ? (key === "—" ? "—" : t(key)) : actionLabel;
}

/** Matches backend AttendanceShiftHistoryEventType.ACTION_REVOKED */
const APPROVAL_HISTORY_EVENT_REVOKED = 4;

export function isApprovalHistoryRevokeEntry(entry: Pick<ShiftActionHistoryItem, "eventType" | "newActionLabel">) {
    return (
        Number(entry.eventType) === APPROVAL_HISTORY_EVENT_REVOKED ||
        entry.newActionLabel === "Revoked"
    );
}

export function formatHistoryActionDisplayLabel(
    t: TranslationFn,
    entry: ShiftActionHistoryItem,
    which: "previous" | "new"
): string {
    if (which === "previous") {
        if (entry.previousStatus === AttendanceApprovalStatus.APPROVED) return t("leave.approved");
        if (entry.previousRejectionActionType) {
            return formatRejectionActionLabel(
                t,
                entry.previousRejectionActionType,
                entry.previousPenaltyAmount
            );
        }
        if (entry.previousStatus === AttendanceApprovalStatus.PENDING) return t("leave.pending");
        if (entry.previousActionLabel) return translateLegacyApprovalActionLabel(t, entry.previousActionLabel);
        return "—";
    }
    if (isApprovalHistoryRevokeEntry(entry)) {
        return t("attendance.approval_action_revoked");
    }
    if (entry.newStatus === AttendanceApprovalStatus.APPROVED) return t("leave.approved");
    if (entry.newRejectionActionType) {
        return formatRejectionActionLabel(t, entry.newRejectionActionType, entry.newPenaltyAmount);
    }
    if (entry.newStatus === AttendanceApprovalStatus.REJECTED) return t("leave.rejected");
    if (entry.newActionLabel) return translateLegacyApprovalActionLabel(t, entry.newActionLabel);
    return "—";
}

export function formatHistoryActionTakenLabel(t: TranslationFn, entry: ShiftActionHistoryItem): string {
    const previousFromApi =
        entry.previousActionLabel && entry.previousActionLabel !== "—"
            ? translateLegacyApprovalActionLabel(t, entry.previousActionLabel)
            : null;
    const nextFromApi = entry.newActionLabel
        ? translateLegacyApprovalActionLabel(t, entry.newActionLabel)
        : null;

    const previous = previousFromApi ?? formatHistoryActionDisplayLabel(t, entry, "previous");
    const next = nextFromApi ?? formatHistoryActionDisplayLabel(t, entry, "new");

    if (previous && previous !== "—" && previous !== next) {
        return `${previous} → ${next}`;
    }
    return next || "-";
}

export async function loadApprovalShiftContext(approvalRequestId: string) {
    const response = await getAttendanceApprovalDetail(approvalRequestId);
    if (response?.status === 2) return null;
    return (response?.data?.shiftContext as ShiftActionContextPayload | null) ?? null;
}

export function resolveApprovalRequestActionHistory(
    approvalRequestId: string | undefined,
    shiftActionHistoryByRequest?: ShiftActionHistoryGroup[],
    requestActionHistory?: ShiftActionHistoryItem[]
): ShiftActionHistoryItem[] {
    if (!approvalRequestId) {
        return requestActionHistory ?? [];
    }

    return (
        shiftActionHistoryByRequest?.find((group) => group.approvalRequestId === approvalRequestId)
            ?.entries ??
        requestActionHistory ??
        []
    );
}

export function hasDisplayableActionHistory(
    requestActionHistory?: ShiftActionHistoryItem[],
    shiftActionHistoryByRequest?: ShiftActionHistoryGroup[]
): boolean {
    if ((requestActionHistory?.length ?? 0) > 0) return true;
    return (shiftActionHistoryByRequest ?? []).some((group) => (group.entries?.length ?? 0) > 0);
}
