import { ManualEntryActionType, ManualEntryRequestStatus } from "@/actions/clientCommon";
import type { ManualEntryRequestPayload } from "@/actions/manualEntryAction";
import {
    formatAttendanceCheckInOutDateTime,
    formatDateInTimezone,
} from "@/helpers/timezoneHelper";
import { formatAppCurrency } from "@/constants/currency";
import moment from "moment-timezone";

const SESSION_TIME_FORMAT = "HH:mm";

export function formatManualEntryShiftTime(shift?: {
    shiftName?: string;
    startTime?: string;
    endTime?: string;
}): string {
    if (!shift) return "-";

    const name = shift.shiftName?.trim() || "";
    const start = shift.startTime?.trim() || "";
    const end = shift.endTime?.trim() || "";
    const times = start && end ? `${start} - ${end}` : start || end;

    if (name && times) return `${name} (${times})`;
    return name || times || "-";
}

export function formatManualEntryActionSummary(
    t: (key: string) => string,
    actionType?: number | null,
    options?: {
        checkInTime?: string | null;
        checkOutTime?: string | null;
        penaltyAmount?: number | null;
    }
): string {
    let label = "-";

    if (!actionType) {
        if (options?.checkInTime?.trim() || options?.checkOutTime?.trim()) {
            label = t("attendance.manual_entry_action_check_in_out");
        } else {
            return "-";
        }
    } else if (actionType === ManualEntryActionType.PENALTY_DEDUCTION) {
        label = t("attendance.approval_reject_penalty_deduction");
    } else if (actionType === ManualEntryActionType.HALF_DAY) {
        label = t("attendance.manual_entry_half_day");
    } else if (actionType === ManualEntryActionType.ABSENT) {
        label = t("attendance.manual_entry_absent");
    } else if (actionType === ManualEntryActionType.DELETE_ATTENDANCE) {
        label = t("attendance.manual_entry_delete_attendance");
    } else if (actionType === ManualEntryActionType.EDIT_ATTENDANCE) {
        label = t("attendance.manual_entry_edit_attendance");
    }

    if (actionType === ManualEntryActionType.PENALTY_DEDUCTION && options?.penaltyAmount) {
        label += ` (${formatAppCurrency(options.penaltyAmount)})`;
    }

    const time = formatManualEntryRequestTime(
        actionType,
        options?.checkInTime,
        options?.checkOutTime
    );
    if (time && time !== "-") {
        label += ` · ${time}`;
    }

    return label;
}

/** Action type label only (no session times) — for list/table columns. */
export function formatManualEntryActionTypeLabel(
    t: (key: string) => string,
    actionType?: number | null,
    options?: {
        penaltyAmount?: number | null;
        checkInTime?: string | null;
        checkOutTime?: string | null;
    }
): string {
    const normalizedActionType =
        actionType == null || Number.isNaN(Number(actionType)) ? null : Number(actionType);

    if (normalizedActionType == null) {
        if (options?.checkInTime?.trim() || options?.checkOutTime?.trim()) {
            return t("attendance.manual_entry_action_check_in_out");
        }
        return "-";
    }

    if (normalizedActionType === ManualEntryActionType.PENALTY_DEDUCTION) {
        const base = t("attendance.approval_reject_penalty_deduction");
        return options?.penaltyAmount ? `${base} (${formatAppCurrency(options.penaltyAmount)})` : base;
    }
    if (normalizedActionType === ManualEntryActionType.HALF_DAY) {
        return t("attendance.manual_entry_half_day");
    }
    if (normalizedActionType === ManualEntryActionType.ABSENT) {
        return t("attendance.manual_entry_absent");
    }
    if (normalizedActionType === ManualEntryActionType.DELETE_ATTENDANCE) {
        return t("attendance.manual_entry_delete_attendance");
    }
    if (normalizedActionType === ManualEntryActionType.EDIT_ATTENDANCE) {
        return t("attendance.manual_entry_edit_attendance");
    }

    return "-";
}

export function resolveManualEntryListActionType(row: {
    status?: number | null;
    actionType?: number | null;
    appliedActionType?: number | null;
}): number | null {
    if (row.status === ManualEntryRequestStatus.APPLIED && row.appliedActionType != null) {
        return Number(row.appliedActionType);
    }
    if (row.actionType == null) return null;
    return Number(row.actionType);
}

export function formatManualEntryListActionLabel(
    t: (key: string) => string,
    row: Pick<
        ManualEntryRequestPayload,
        | "status"
        | "actionType"
        | "appliedActionType"
        | "checkInTime"
        | "checkOutTime"
        | "appliedCheckInTime"
        | "appliedCheckOutTime"
        | "penaltyAmount"
        | "appliedPenaltyAmount"
    >
): string {
    return formatManualEntryActionTypeLabel(t, resolveManualEntryListActionType(row), {
        penaltyAmount: row.appliedPenaltyAmount ?? row.penaltyAmount,
        checkInTime: row.appliedCheckInTime ?? row.checkInTime,
        checkOutTime: row.appliedCheckOutTime ?? row.checkOutTime,
    });
}

export function resolveManualEntryRequestDisplayStatus(row: {
    status?: number | null;
    displayStatus?: number | null;
}): number | null {
    if (row.displayStatus != null && !Number.isNaN(Number(row.displayStatus))) {
        return Number(row.displayStatus);
    }
    if (row.status != null && !Number.isNaN(Number(row.status))) {
        return Number(row.status);
    }
    return null;
}

function translateStatusLabel(
    t: (key: string) => string,
    key: string,
    fallback: string
): string {
    const label = t(key);
    if (!label || label === key) return fallback;
    return label;
}

export function formatManualEntryRequestStatusLabel(
    t: (key: string) => string,
    status?: number | null
): string {
    const normalized = status != null ? Number(status) : null;

    if (normalized === ManualEntryRequestStatus.PENDING) {
        return translateStatusLabel(t, "attendance.manual_entry_status_pending", "Pending");
    }
    if (normalized === ManualEntryRequestStatus.APPLIED) {
        return translateStatusLabel(t, "attendance.manual_entry_status_applied", "Approved");
    }
    if (normalized === ManualEntryRequestStatus.REJECTED) {
        return translateStatusLabel(t, "attendance.manual_entry_status_rejected", "Rejected");
    }
    if (normalized === ManualEntryRequestStatus.CANCELLED) {
        return translateStatusLabel(t, "attendance.manual_entry_status_cancelled", "Cancelled");
    }
    if (normalized === ManualEntryRequestStatus.SUPERSEDED) {
        return translateStatusLabel(t, "attendance.manual_entry_status_superseded", "Replaced");
    }
    if (normalized === ManualEntryRequestStatus.REVOKED) {
        return translateStatusLabel(t, "penalty.revoked", "Revoked");
    }
    return translateStatusLabel(t, "attendance.manual_entry_status_pending", "Pending");
}

export function getManualEntryStatusBadgeVariant(
    status?: number | null
): "lightWarning" | "lightSuccess" | "lightDanger" | "outlineSecondary" {
    const normalized = status != null ? Number(status) : null;

    if (normalized === ManualEntryRequestStatus.PENDING) return "lightWarning";
    if (normalized === ManualEntryRequestStatus.APPLIED) return "lightSuccess";
    if (normalized === ManualEntryRequestStatus.REJECTED) return "lightDanger";
    if (normalized === ManualEntryRequestStatus.REVOKED) return "lightWarning";
    return "outlineSecondary";
}

/** Local text color override so light badges keep tone-on-tone color (do not edit badge.tsx). */
export function getManualEntryStatusBadgeClassName(status?: number | null): string {
    const variant = getManualEntryStatusBadgeVariant(status);
    if (variant === "lightSuccess") return "text-green-700";
    if (variant === "lightDanger") return "text-red-700";
    if (variant === "lightWarning") return "text-yellow-600";
    return "text-secondary dark:text-white";
}

export function enrichManualEntryDayRequestStatuses<
    T extends {
        requestId: string;
        requestNumber?: number;
        status?: number | null;
        displayStatus?: number | null;
    },
>(requests: T[]): Array<T & { displayStatus: number }> {
    const resolved = requests.map((request) => ({
        request,
        status: resolveManualEntryRequestDisplayStatus(request),
    }));

    const latestAppliedRequestId = resolved
        .filter((entry) => entry.status === ManualEntryRequestStatus.APPLIED)
        .sort(
            (a, b) =>
                (b.request.requestNumber ?? 0) - (a.request.requestNumber ?? 0)
        )[0]?.request.requestId;

    return resolved.map(({ request, status }) => {
        const backendDisplay =
            request.displayStatus != null && !Number.isNaN(Number(request.displayStatus))
                ? Number(request.displayStatus)
                : null;
        let displayStatus = backendDisplay ?? status;

        if (displayStatus === ManualEntryRequestStatus.SUPERSEDED) {
            return { ...request, displayStatus: ManualEntryRequestStatus.SUPERSEDED };
        }

        if (
            displayStatus === ManualEntryRequestStatus.APPLIED &&
            latestAppliedRequestId &&
            request.requestId !== latestAppliedRequestId
        ) {
            displayStatus = ManualEntryRequestStatus.SUPERSEDED;
        }

        if (displayStatus == null || Number.isNaN(displayStatus)) {
            displayStatus = ManualEntryRequestStatus.PENDING;
        }

        return {
            ...request,
            displayStatus,
        };
    });
}

export function formatManualEntryRequestTime(
    actionType?: number | null,
    checkInTime?: string | null,
    checkOutTime?: string | null
): string {
    if (actionType === ManualEntryActionType.ABSENT) return "-";

    const start = checkInTime?.trim() || "";
    const end = checkOutTime?.trim() || "";

    if (start && end) return `${start} - ${end}`;
    if (start) return start;
    return end || "-";
}

export function formatManualEntrySessionTime(
    t: (key: string) => string,
    row: Pick<
        ManualEntryRequestPayload,
        "actionType" | "checkInTime" | "checkOutTime" | "targetAttendance"
    >,
    companyTimezone?: string
): string {
    if (row.actionType === ManualEntryActionType.ABSENT) return "-";

    if (row.actionType === ManualEntryActionType.DELETE_ATTENDANCE) {
        const target = row.targetAttendance;
        if (target?.checkIn) {
            const checkIn = formatDateInTimezone(target.checkIn, companyTimezone, SESSION_TIME_FORMAT);
            if (target.autoCheckedOut || !target.checkOut) {
                return `${checkIn} - ${t("attendance.missing")}`;
            }
            const checkOut = formatDateInTimezone(target.checkOut, companyTimezone, SESSION_TIME_FORMAT);
            return `${checkIn} - ${checkOut}`;
        }
    }

    return formatManualEntryRequestTime(row.actionType, row.checkInTime, row.checkOutTime);
}

function normalizeOptionalText(value?: string | null): string {
    return value?.trim() ?? "";
}

function normalizeOptionalNumber(value?: number | null): number | null {
    if (value == null || Number.isNaN(Number(value))) return null;
    return Number(value);
}

export function getCompanyAppliedActionType(row: ManualEntryRequestPayload): number | null {
    if (row.status !== ManualEntryRequestStatus.APPLIED) return null;
    return row.appliedActionType ?? row.actionType ?? null;
}

export function hasManualEntryActionMismatch(row: ManualEntryRequestPayload): boolean {
    const appliedActionType = getCompanyAppliedActionType(row);
    if (appliedActionType == null) return false;
    if (appliedActionType !== row.actionType) return true;

    const siteCheckIn = normalizeOptionalText(row.checkInTime);
    const siteCheckOut = normalizeOptionalText(row.checkOutTime);
    const companyCheckIn = normalizeOptionalText(row.appliedCheckInTime ?? row.checkInTime);
    const companyCheckOut = normalizeOptionalText(row.appliedCheckOutTime ?? row.checkOutTime);

    if (
        appliedActionType !== ManualEntryActionType.ABSENT &&
        appliedActionType !== ManualEntryActionType.DELETE_ATTENDANCE &&
        (siteCheckIn !== companyCheckIn || siteCheckOut !== companyCheckOut)
    ) {
        return true;
    }

    if (appliedActionType === ManualEntryActionType.PENALTY_DEDUCTION) {
        const sitePenalty = normalizeOptionalNumber(row.penaltyAmount);
        const companyPenalty = normalizeOptionalNumber(row.appliedPenaltyAmount ?? row.penaltyAmount);
        if (sitePenalty !== companyPenalty) return true;
    }

    return false;
}

type PendingManualEntryRequest = {
    _id?: string;
    actionType?: number | null;
    status?: number | null;
    checkInTime?: string | null;
    checkOutTime?: string | null;
    penaltyAmount?: number | null;
    reason?: string | null;
    requestedByName?: string | null;
};

export function getPendingManualEntryRequests(
    data?: {
        pendingManualEntryRequests?: PendingManualEntryRequest[] | null;
        pendingManualEntryRequest?: PendingManualEntryRequest | null;
        latestPendingManualEntryActionType?: number | null;
    } | null
): PendingManualEntryRequest[] {
    if (data?.pendingManualEntryRequests?.length) {
        return data.pendingManualEntryRequests;
    }
    if (data?.pendingManualEntryRequest?._id) {
        return [data.pendingManualEntryRequest];
    }
    return [];
}

function buildPendingManualEntryMoment(
    date: string,
    time: string,
    companyTimezone: string
) {
    const baseDate = moment(date).format("YYYY-MM-DD");
    const [hours, minutes] = time.split(":").map(Number);
    return moment
        .tz(baseDate, companyTimezone || "UTC")
        .set({ hour: hours, minute: minutes, second: 0, millisecond: 0 });
}

export function attendanceMatchesPendingManualEntryRequest(
    attendance: { checkIn: string; checkOut?: string | null },
    pending: PendingManualEntryRequest,
    date: string,
    companyTimezone: string
): boolean {
    if (pending.actionType === ManualEntryActionType.ABSENT) return false;
    if (!pending.checkInTime?.trim() || !pending.checkOutTime?.trim() || !attendance.checkOut) {
        return false;
    }

    const expectedCheckIn = buildPendingManualEntryMoment(
        date,
        pending.checkInTime.trim(),
        companyTimezone
    );
    let expectedCheckOut = buildPendingManualEntryMoment(
        date,
        pending.checkOutTime.trim(),
        companyTimezone
    );
    if (!expectedCheckOut.isAfter(expectedCheckIn)) {
        expectedCheckOut = expectedCheckOut.add(1, "day");
    }

    const actualCheckIn = moment(attendance.checkIn).tz(companyTimezone || "UTC");
    const actualCheckOut = moment(attendance.checkOut).tz(companyTimezone || "UTC");

    return (
        Math.abs(actualCheckIn.diff(expectedCheckIn, "minutes")) <= 1 &&
        Math.abs(actualCheckOut.diff(expectedCheckOut, "minutes")) <= 1
    );
}

export function filterAttendancesForPendingManualEntry<T extends { checkIn: string; checkOut?: string | null }>(
    attendances: T[] | undefined,
    pendingRequests: PendingManualEntryRequest | PendingManualEntryRequest[] | null | undefined,
    date: string,
    companyTimezone: string
): T[] {
    const pendingList = Array.isArray(pendingRequests)
        ? pendingRequests
        : pendingRequests
          ? [pendingRequests]
          : [];

    if (!attendances?.length || !pendingList.length) return attendances ?? [];

    return attendances.filter(
        (attendance) =>
            !pendingList.some((pending) =>
                attendanceMatchesPendingManualEntryRequest(
                    attendance,
                    pending,
                    date,
                    companyTimezone
                )
            )
    );
}

export function formatPendingManualEntryCheckInOutDateTime(
    date: string,
    time: string | null | undefined,
    companyTimezone: string
): string {
    if (!time?.trim()) return "--";
    const dateTime = buildPendingManualEntryMoment(date, time.trim(), companyTimezone);
    return formatAttendanceCheckInOutDateTime(dateTime.toISOString(), companyTimezone);
}

export function pendingManualEntryHasSessionTimes(
    pending: PendingManualEntryRequest | null | undefined
): boolean {
    return Boolean(
        pending &&
            pending.actionType !== ManualEntryActionType.ABSENT &&
            pending.checkInTime?.trim() &&
            pending.checkOutTime?.trim()
    );
}
