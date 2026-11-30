import type { LeaveEditDateSnapshot, LeaveEditSnapshot } from "@/components/common/leave/leaveEditHistoryTypes";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

export const formatLeaveTypeLabel = (
    snapshot: LeaveEditSnapshot | undefined,
    t: TranslationFunction
): string => {
    if (!snapshot) return "-";
    if (snapshot.leaveName && snapshot.leaveCode) {
        return `${snapshot.leaveName} (${snapshot.leaveCode})`;
    }
    if (snapshot.leaveName) return snapshot.leaveName;
    if (snapshot.leaveCode) return snapshot.leaveCode;
    if (snapshot.leaveType) {
        return t(`leave.types.${snapshot.leaveType}`, { defaultValue: "-" });
    }
    return "-";
};

export const formatLeaveDatesSnapshot = (
    leaveDate: LeaveEditDateSnapshot[] | undefined,
    t: TranslationFunction,
    timezone?: string
): string => {
    if (!leaveDate?.length) return "-";

    return leaveDate
        .map((entry) => {
            const dateLabel = timezone
                ? formatDateInTimezone(entry.date, timezone, "DD-MM-YYYY")
                : entry.date;
            const durationLabel = t(`leave.duration_types.${entry.durationType}`, { defaultValue: "-" });
            return `${dateLabel} (${durationLabel})`;
        })
        .join(", ");
};

export type LeaveEditChangeLine = {
    key: string;
    label: string;
    before: string;
    after: string;
};

export const buildLeaveEditChangeLines = (
    before: LeaveEditSnapshot,
    after: LeaveEditSnapshot,
    t: TranslationFunction,
    timezone?: string
): LeaveEditChangeLine[] => {
    const lines: LeaveEditChangeLine[] = [];

    const beforeType = formatLeaveTypeLabel(before, t);
    const afterType = formatLeaveTypeLabel(after, t);
    if (beforeType !== afterType) {
        lines.push({
            key: "leaveType",
            label: t("leave.edit_history.field.leave_type"),
            before: beforeType,
            after: afterType,
        });
    }

    const beforeDays = before.totalDays ?? 0;
    const afterDays = after.totalDays ?? 0;
    if (beforeDays !== afterDays) {
        lines.push({
            key: "totalDays",
            label: t("leave.edit_history.field.total_days"),
            before: String(beforeDays),
            after: String(afterDays),
        });
    }

    const beforeDates = formatLeaveDatesSnapshot(before.leaveDate, t, timezone);
    const afterDates = formatLeaveDatesSnapshot(after.leaveDate, t, timezone);
    if (beforeDates !== afterDates) {
        lines.push({
            key: "leaveDates",
            label: t("leave.edit_history.field.leave_dates"),
            before: beforeDates,
            after: afterDates,
        });
    }

    const beforeReason = (before.reason ?? "").trim();
    const afterReason = (after.reason ?? "").trim();
    if (beforeReason !== afterReason) {
        lines.push({
            key: "reason",
            label: t("leave.edit_history.field.reason"),
            before: beforeReason || "-",
            after: afterReason || "-",
        });
    }

    return lines;
};
