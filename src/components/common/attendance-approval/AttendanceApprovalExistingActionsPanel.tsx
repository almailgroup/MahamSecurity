"use client";

import { ShiftActionContextPayload } from "@/actions/attendanceApprovalAction";
import {
    formatApprovalRequestLabel,
    formatDisplayApprovalActionLabel,
    sortDisplayableActionsByRequestOrder,
} from "@/helpers/attendanceApprovalActionUiHelper";
import { formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";
import { CalendarDays, ClipboardList, Info, Sun, User } from "lucide-react";

type PanelVariant = "default" | "highlight";

type Props = {
    shiftContext: ShiftActionContextPayload;
    companyTimezone: string;
    guardNameFallback?: string;
    actualTimeFallback?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    className?: string;
    variant?: PanelVariant;
};

const variantStyles: Record<
    PanelVariant,
    {
        shell: string;
        title: string;
        label: string;
        metaChip: string;
        mobileCard: string;
        mobileLabel: string;
        tableWrap: string;
        table: string;
        tableHead: string;
        tableRow: string;
        help: string;
    }
> = {
    default: {
        shell: "rounded-xl border bg-card",
        title: "text-sm font-semibold text-foreground",
        label: "text-muted-foreground",
        metaChip: "",
        mobileCard: "rounded-md border bg-muted/20 p-3 text-sm text-foreground",
        mobileLabel: "font-medium text-muted-foreground",
        tableWrap: "hidden sm:block rounded-md border overflow-hidden",
        table: "w-full min-w-[32rem] text-sm text-foreground",
        tableHead: "bg-muted/30 border-b",
        tableRow: "border-t",
        help: "text-sm text-muted-foreground break-words",
    },
    highlight: {
        shell: "rounded-xl border bg-muted/20",
        title: "text-sm font-semibold text-foreground",
        label: "text-muted-foreground",
        metaChip:
            "flex min-w-0 items-center gap-2 rounded-lg border bg-background/60 px-3 py-2 text-sm text-foreground dark:bg-background/30",
        mobileCard: "rounded-md border bg-background/50 p-3 text-sm text-foreground dark:bg-background/20",
        mobileLabel: "font-medium text-muted-foreground",
        tableWrap: "hidden sm:block rounded-md border overflow-hidden",
        table: "w-full min-w-[32rem] text-sm text-foreground",
        tableHead: "bg-muted/30 border-b",
        tableRow: "border-t",
        help: "text-sm text-muted-foreground break-words",
    },
};

export default function AttendanceApprovalExistingActionsPanel({
    shiftContext,
    companyTimezone,
    guardNameFallback,
    actualTimeFallback,
    t,
    className = "",
    variant = "default",
}: Props) {
    const displayableExistingActions = sortDisplayableActionsByRequestOrder(
        shiftContext.displayableExistingActions ?? []
    );
    if (displayableExistingActions.length === 0) return null;

    const styles = variantStyles[variant];
    const isHighlight = variant === "highlight";

    const formatDateTime = (value?: string) => formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const shiftDateLabel = shiftContext.shiftDate
        ? formatDateInTimezone(shiftContext.shiftDate, companyTimezone)
        : actualTimeFallback
          ? formatDateInTimezone(actualTimeFallback, companyTimezone)
          : "-";

    const guardName = shiftContext.guardName || guardNameFallback || "-";
    const shiftName = shiftContext.shiftName || "-";

    const helpMessage = shiftContext.warningMessageKey
        ? t(shiftContext.warningMessageKey)
        : t("attendance.approval_existing_shift_actions_help");

    return (
        <div className={cn(styles.shell, "px-3 py-4 sm:px-5 sm:py-5 space-y-3 sm:space-y-4", className)}>
            <div className="flex items-center gap-2">
                {isHighlight && <ClipboardList className="size-4 shrink-0 text-muted-foreground" />}
                <h3 className={styles.title}>{t("attendance.approval_existing_shift_actions_title")}</h3>
            </div>

            {isHighlight ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div className={styles.metaChip}>
                        <User className="size-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">{t("attendance.guard_name")}</p>
                            <p className="truncate font-medium">{guardName}</p>
                        </div>
                    </div>
                    <div className={styles.metaChip}>
                        <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">{t("attendance.approval_shift_date")}</p>
                            <p className="truncate font-medium">{shiftDateLabel}</p>
                        </div>
                    </div>
                    <div className={styles.metaChip}>
                        <Sun className="size-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">{t("attendance.approval_shift_name")}</p>
                            <p className="truncate font-medium">{shiftName}</p>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-2 text-sm text-foreground sm:grid-cols-2 lg:grid-cols-3">
                    <div className="min-w-0 break-words">
                        <span className={styles.label}>{t("attendance.guard_name")}: </span>
                        <span className="font-medium">{guardName}</span>
                    </div>
                    <div className="min-w-0 break-words">
                        <span className={styles.label}>{t("attendance.approval_shift_date")}: </span>
                        <span className="font-medium">{shiftDateLabel}</span>
                    </div>
                    <div className="min-w-0 break-words sm:col-span-2 lg:col-span-1">
                        <span className={styles.label}>{t("attendance.approval_shift_name")}: </span>
                        <span className="font-medium">{shiftName}</span>
                    </div>
                </div>
            )}

            <div className="space-y-2 sm:hidden">
                {displayableExistingActions.map((item) => (
                    <div key={item.approvalRequestId} className={styles.mobileCard}>
                        <div className="grid grid-cols-1 gap-1.5">
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("attendance.approval_request_column")}:{" "}
                                </span>
                                {formatApprovalRequestLabel(
                                    t,
                                    item.requestNumber ??
                                        (Number(item.requestLabel.match(/\d+/)?.[0]) || 1)
                                )}
                            </div>
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("attendance.approval_action_column")}:{" "}
                                </span>
                                {formatDisplayApprovalActionLabel(t, item)}
                            </div>
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("attendance.approval_by_column")}:{" "}
                                </span>
                                {item.performedByName || "-"}
                            </div>
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("attendance.approval_datetime_column")}:{" "}
                                </span>
                                {item.performedAt ? formatDateTime(item.performedAt) : "-"}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className={styles.tableWrap}>
                <div className="overflow-x-auto">
                    <table className={styles.table}>
                        <thead className={styles.tableHead}>
                            <tr>
                                <th className="px-3 py-2 text-left font-medium">
                                    {t("attendance.approval_request_column")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium">
                                    {t("attendance.approval_action_column")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium">
                                    {t("attendance.approval_by_column")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium">
                                    {t("attendance.approval_datetime_column")}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {displayableExistingActions.map((item) => (
                                <tr key={item.approvalRequestId} className={styles.tableRow}>
                                    <td className="px-3 py-2 align-top break-words">
                                        {formatApprovalRequestLabel(
                                            t,
                                            item.requestNumber ??
                                                (Number(item.requestLabel.match(/\d+/)?.[0]) || 1)
                                        )}
                                    </td>
                                    <td className="px-3 py-2 align-top break-words">
                                        {formatDisplayApprovalActionLabel(t, item)}
                                    </td>
                                    <td className="px-3 py-2 align-top break-words">
                                        {item.performedByName || "-"}
                                    </td>
                                    <td className="px-3 py-2 align-top break-words whitespace-nowrap">
                                        {item.performedAt ? formatDateTime(item.performedAt) : "-"}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {isHighlight ? (
                <div className="flex gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5">
                    <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <p className={styles.help}>{helpMessage}</p>
                </div>
            ) : (
                <p className={styles.help}>{helpMessage}</p>
            )}
        </div>
    );
}
