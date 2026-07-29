"use client";

import type { ManualEntryShiftContextPayload, ManualEntryShiftRequestAction } from "@/actions/manualEntryAction";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { formatManualEntryRequestLabel } from "@/helpers/manualEntryActionUiHelper";
import {
    enrichManualEntryDayRequestStatuses,
    formatManualEntryActionSummary,
    formatManualEntryRequestStatusLabel,
    getManualEntryStatusBadgeClassName,
    getManualEntryStatusBadgeVariant,
} from "@/helpers/manualEntryShiftHelper";
import {
    formatAttendanceCheckInOutDateTime,
    formatDateInTimezone,
} from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";
import { CalendarDays, ChevronDown, ClipboardList, Sun, User } from "lucide-react";
import { useState } from "react";

type PanelVariant = "default" | "highlight";

type Props = {
    shiftContext: ManualEntryShiftContextPayload;
    companyTimezone: string;
    guardNameFallback?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    className?: string;
    variant?: PanelVariant;
    helpTextKey?: string;
    collapsible?: boolean;
    defaultOpen?: boolean;
    /** @deprecated Use variant="highlight" instead */
    showSummaryHeader?: boolean;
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
        shell: "rounded-xl border bg-muted/20",
        title: "text-sm font-semibold text-foreground",
        label: "text-muted-foreground",
        metaChip: "",
        mobileCard: "rounded-md border bg-background/50 p-3 text-sm text-foreground dark:bg-background/20",
        mobileLabel: "font-medium text-muted-foreground",
        tableWrap: "rounded-md border",
        table: "w-full table-fixed text-sm text-foreground",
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
        table: "w-full table-fixed text-sm text-foreground",
        tableHead: "bg-muted/30 border-b",
        tableRow: "border-t",
        help: "text-sm text-muted-foreground break-words",
    },
};

const requestsListScrollClass =
    "max-h-[min(260px,38vh)] overflow-y-auto overflow-x-hidden overscroll-contain";

function ManualEntryRequestStatusBadge({
    status,
    t,
}: {
    status: number;
    t: (key: string) => string;
}) {
    return (
        <Badge
            variant={getManualEntryStatusBadgeVariant(status)}
            className={cn(
                "shrink-0 whitespace-nowrap normal-case",
                getManualEntryStatusBadgeClassName(status)
            )}
        >
            {formatManualEntryRequestStatusLabel(t, status)}
        </Badge>
    );
}

function ManualEntryRequestStatusCell({
    request,
    t,
}: {
    request: ManualEntryShiftRequestAction & { displayStatus: number };
    t: (key: string, options?: Record<string, unknown>) => string;
}) {
    return (
        <div className="flex flex-col items-start gap-1">
            <ManualEntryRequestStatusBadge status={request.displayStatus} t={t} />
            {request.supersededByRequestNumber != null && (
                <span className="text-xs text-muted-foreground">
                    {t("attendance.manual_entry_superseded_by", {
                        request: formatManualEntryRequestLabel(t, request.supersededByRequestNumber),
                    })}
                </span>
            )}
        </div>
    );
}

export default function ManualEntryShiftRequestsPanel({
    shiftContext,
    companyTimezone,
    guardNameFallback,
    t,
    className = "",
    variant,
    helpTextKey = "attendance.manual_entry_same_day_requests_help",
    collapsible = false,
    defaultOpen = true,
    showSummaryHeader,
}: Props) {
    const [open, setOpen] = useState(defaultOpen);

    const dayRequests = enrichManualEntryDayRequestStatuses(shiftContext.dayRequests ?? []);
    if (dayRequests.length === 0) return null;

    const resolvedVariant: PanelVariant =
        variant ?? (showSummaryHeader === true ? "highlight" : "default");
    const styles = variantStyles[resolvedVariant];
    const isHighlight = resolvedVariant === "highlight";

    const formatDateTime = (value?: string) => formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const shiftDateLabel = shiftContext.shiftDate
        ? formatDateInTimezone(shiftContext.shiftDate, companyTimezone)
        : "-";
    const guardName = shiftContext.guardName || guardNameFallback || "-";
    const shiftName = shiftContext.shiftName || "-";

    const formatActionLabel = (request: (typeof dayRequests)[number]) =>
        formatManualEntryActionSummary(t, request.actionType, {
            checkInTime: request.checkInTime,
            checkOutTime: request.checkOutTime,
            penaltyAmount: request.penaltyAmount,
        });

    const panelTitle = (
        <div className="flex min-w-0 items-center gap-2">
            <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
            <h3 className={styles.title}>{t("attendance.manual_entry_same_day_requests_title")}</h3>
        </div>
    );

    const panelBody = (
        <>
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

            <p className={styles.help}>{t(helpTextKey)}</p>

            <div className={cn("space-y-2 sm:hidden", requestsListScrollClass)}>
                {dayRequests.map((request) => (
                    <div key={request.requestId} className={styles.mobileCard}>
                        <div className="grid grid-cols-1 gap-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-medium">
                                    <span className={styles.mobileLabel}>
                                        {t("general_module.id")}:{" "}
                                    </span>
                                    {request.requestNumber ??
                                        (Number(String(request.requestLabel).match(/\d+/)?.[0]) || 1)}
                                </p>
                                <ManualEntryRequestStatusCell request={request} t={t} />
                            </div>
                            <div className="break-words">
                                <span className={styles.mobileLabel}>
                                    {t("attendance.approval_action_column")}:{" "}
                                </span>
                                {formatActionLabel(request)}
                            </div>
                            {request.createdAt && (
                                <p className="text-xs text-muted-foreground">
                                    {t("attendance.manual_entry_req_time")}: {formatDateTime(request.createdAt)}
                                </p>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            <div className={cn(styles.tableWrap, requestsListScrollClass, "hidden sm:block")}>
                    <table className={styles.table}>
                        <thead className={cn(styles.tableHead, "sticky top-0 z-[1] bg-muted/95 backdrop-blur-[1px]")}>
                            <tr>
                                <th className="w-[4rem] px-3 py-2 text-left font-medium text-foreground">
                                    {t("general_module.id")}
                                </th>
                                <th className="min-w-[9rem] px-3 py-2 text-left font-medium text-foreground break-words">
                                    {t("attendance.approval_action_column")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium text-foreground whitespace-nowrap">
                                    {t("attendance.manual_entry_req_time")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium text-foreground break-words">
                                    {t("attendance.manual_entry_request_status")}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {dayRequests.map((request) => (
                                <tr key={request.requestId} className={styles.tableRow}>
                                    <td className="px-3 py-2 align-top">
                                        {request.requestNumber ??
                                            (Number(String(request.requestLabel).match(/\d+/)?.[0]) || 1)}
                                    </td>
                                    <td className="px-3 py-2 align-top break-words">
                                        {formatActionLabel(request)}
                                    </td>
                                    <td className="px-3 py-2 align-top whitespace-nowrap text-muted-foreground">
                                        {request.createdAt ? formatDateTime(request.createdAt) : "-"}
                                    </td>
                                    <td className="px-3 py-2 align-top">
                                        <ManualEntryRequestStatusCell request={request} t={t} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
            </div>
        </>
    );

    if (collapsible) {
        return (
            <Collapsible
                open={open}
                onOpenChange={setOpen}
                className={cn(styles.shell, className)}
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
                <CollapsibleContent>
                    <div className="space-y-3 px-3 pb-4 pt-3 sm:space-y-4 sm:px-5 sm:pb-5 sm:pt-4">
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
