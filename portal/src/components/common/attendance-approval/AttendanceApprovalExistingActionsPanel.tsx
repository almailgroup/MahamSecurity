"use client";

import { ShiftActionContextPayload } from "@/actions/attendanceApprovalAction";
import {
    formatApprovalActorDisplay,
    formatDisplayApprovalActionLabel,
    sortDisplayableActionsByRequestOrder,
} from "@/helpers/attendanceApprovalActionUiHelper";
import {
    getAttendanceApprovalActualTimeLabel,
    getAttendanceApprovalTypeBadgeVariant,
    getAttendanceApprovalTypeLabel,
} from "@/helpers/attendanceApprovalTypeHelper";
import { Badge } from "@/components/ui/badge";
import { formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { CalendarDays, ChevronDown, ClipboardList, Info, Sun, User } from "lucide-react";
import { useState } from "react";

type PanelVariant = "default" | "highlight";

type Props = {
    shiftContext: ShiftActionContextPayload;
    companyTimezone: string;
    guardNameFallback?: string;
    actualTimeFallback?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    className?: string;
    variant?: PanelVariant;
    collapsible?: boolean;
    defaultOpen?: boolean;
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
        tableWrap: "rounded-md border",
        table: "w-full text-sm text-foreground",
        tableHead: "bg-muted/30 border-b",
        tableRow: "border-t",
        help: "text-sm text-muted-foreground break-words",
    },
};

const requestsListScrollClass =
    "max-h-[min(260px,38vh)] overflow-y-auto overflow-x-auto overscroll-contain";

export default function AttendanceApprovalExistingActionsPanel({
    shiftContext,
    companyTimezone,
    guardNameFallback,
    actualTimeFallback,
    t,
    className = "",
    variant = "default",
    collapsible = false,
    defaultOpen = true,
}: Props) {
    const [open, setOpen] = useState(defaultOpen);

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

    const panelTitle = (
        <div className="flex min-w-0 items-center gap-2">
            {isHighlight && <ClipboardList className="size-4 shrink-0 text-muted-foreground" />}
            <h3 className={styles.title}>{t("attendance.approval_existing_shift_actions_title")}</h3>
        </div>
    );

    const panelBody = (
        <>


            {collapsible ? (
                <div className="flex gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5">
                    <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <p className={styles.help}>{helpMessage}</p>
                </div>
            ) : null}

            <div className="space-y-2 sm:hidden">
                {displayableExistingActions.map((item) => (
                    <div key={item.approvalRequestId} className={styles.mobileCard}>
                        <div className="grid grid-cols-1 gap-1.5">
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("general_module.id")}:{" "}
                                </span>
                                {item.requestNumber ??
                                    (Number(item.requestLabel.match(/\d+/)?.[0]) || 1)}
                            </div>
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("attendance.approval_type")}:{" "}
                                </span>
                                <Badge
                                    variant={getAttendanceApprovalTypeBadgeVariant(item.type)}
                                    size="sm"
                                    className="shrink-0 whitespace-nowrap text-xs font-medium"
                                >
                                    {getAttendanceApprovalTypeLabel(t, item.type)}
                                </Badge>
                            </div>
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("attendance.approval_scheduled_time")}:{" "}
                                </span>
                                {item.scheduledTime ? formatDateTime(item.scheduledTime) : "-"}
                            </div>
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {getAttendanceApprovalActualTimeLabel(t, item.type)}:{" "}
                                </span>
                                {item.actualTime ? formatDateTime(item.actualTime) : "-"}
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
                                {formatApprovalActorDisplay(
                                    t,
                                    item.performedByName,
                                    item.performedByUserType
                                )}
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

            <div className={cn(styles.tableWrap, collapsible && requestsListScrollClass, "hidden sm:block")}>
                <table className={cn(styles.table, collapsible && "min-w-[48rem]")}>
                    <thead
                        className={cn(
                            styles.tableHead,
                            collapsible && "sticky top-0 z-[1] bg-muted/95 backdrop-blur-[1px]"
                        )}
                    >
                        <tr>
                            <th className="w-[4rem] px-3 py-2 text-left font-medium">
                                {t("general_module.id")}
                            </th>
                            <th className="min-w-[9.5rem] px-3 py-2 text-left font-medium whitespace-nowrap">
                                {t("attendance.approval_type")}
                            </th>
                            <th className="min-w-[9rem] px-3 py-2 text-left font-medium whitespace-nowrap">
                                {t("attendance.approval_scheduled_time")}
                            </th>
                            <th className="min-w-[9rem] px-3 py-2 text-left font-medium whitespace-nowrap">
                                {t("attendance.approval_actual_time")}
                            </th>
                            <th className="min-w-[9rem] px-3 py-2 text-left font-medium">
                                {t("attendance.approval_action_column")}
                            </th>
                            <th className="min-w-[6rem] px-3 py-2 text-left font-medium">
                                {t("attendance.approval_by_column")}
                            </th>
                            <th className="w-[10.5rem] px-3 py-2 text-left font-medium whitespace-nowrap">
                                {t("attendance.approval_datetime_column")}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {displayableExistingActions.map((item) => (
                            <tr key={item.approvalRequestId} className={styles.tableRow}>
                                <td className="px-3 py-2 align-top break-words">
                                    {item.requestNumber ??
                                        (Number(item.requestLabel.match(/\d+/)?.[0]) || 1)}
                                </td>
                                <td className="px-3 py-2 align-top whitespace-nowrap">
                                    <Badge
                                        variant={getAttendanceApprovalTypeBadgeVariant(item.type)}
                                        size="sm"
                                        className="inline-flex shrink-0 whitespace-nowrap text-xs font-medium"
                                    >
                                        {getAttendanceApprovalTypeLabel(t, item.type)}
                                    </Badge>
                                </td>
                                <td className="px-3 py-2 align-top whitespace-nowrap">
                                    {item.scheduledTime ? formatDateTime(item.scheduledTime) : "-"}
                                </td>
                                <td className="px-3 py-2 align-top whitespace-nowrap">
                                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                        <span className="text-[11px] text-muted-foreground">
                                            {getAttendanceApprovalActualTimeLabel(t, item.type)}:
                                        </span>
                                        <span>{item.actualTime ? formatDateTime(item.actualTime) : "-"}</span>
                                    </div>
                                </td>
                                <td className="px-3 py-2 align-top break-words">
                                    {formatDisplayApprovalActionLabel(t, item)}
                                </td>
                                <td className="px-3 py-2 align-top break-words">
                                    {formatApprovalActorDisplay(
                                    t,
                                    item.performedByName,
                                    item.performedByUserType
                                )}
                                </td>
                                <td className="w-[10.5rem] px-3 py-2 align-top whitespace-nowrap">
                                    {item.performedAt ? formatDateTime(item.performedAt) : "-"}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {!collapsible && isHighlight ? (
                <div className="flex gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5">
                    <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <p className={styles.help}>{helpMessage}</p>
                </div>
            ) : !collapsible ? (
                <p className={styles.help}>{helpMessage}</p>
            ) : null}
        </>
    );

    if (collapsible) {
        return (
            <Collapsible
                open={open}
                onOpenChange={setOpen}
                className={cn(styles.shell, "min-w-0 w-full overflow-hidden", className)}
            >
                <CollapsibleTrigger
                    className={cn(
                        "flex w-full items-center justify-between gap-3 px-3 py-4 text-left transition-colors hover:bg-muted/30 sm:px-5",
                        open && "border-b border-border"
                    )}
                >
                    {panelTitle}
                    <ChevronDown
                        className={cn(
                            "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                            open && "rotate-180"
                        )}
                    />
                </CollapsibleTrigger>
                <CollapsibleContent className="min-w-0">
                    <div className="min-w-0 space-y-3 px-3 pb-4 pt-3 sm:space-y-4 sm:px-5 sm:pb-5 sm:pt-4">
                        {panelBody}
                    </div>
                </CollapsibleContent>
            </Collapsible>
        );
    }

    return (
        <div className={cn(styles.shell, "px-3 py-4 sm:px-5 sm:py-5 space-y-3 sm:space-y-4", className)}>
            {panelTitle}
            {panelBody}
        </div>
    );
}
