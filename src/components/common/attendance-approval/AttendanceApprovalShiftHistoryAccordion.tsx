"use client";

import {
    ShiftActionHistoryGroup,
    ShiftActionHistoryItem,
} from "@/actions/attendanceApprovalAction";
import {
    formatApprovalActorDisplay,
    isApprovalHistoryRevokeEntry,
} from "@/helpers/attendanceApprovalActionUiHelper";
import { getAttendanceApprovalActualTimeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

type Props = {
    groups: ShiftActionHistoryGroup[];
    formatDateTime: (value?: string) => string;
    formatActionTaken: (entry: ShiftActionHistoryItem) => string;
    formatRequestLabel: (requestNumber: number) => string;
    getTypeLabel: (type?: number) => string;
    currentRequestId?: string;
    scrollable?: boolean;
    t: (key: string, options?: Record<string, unknown>) => string;
};

export function AttendanceApprovalHistoryTimeline({
    entries,
    formatDateTime,
    formatActionTaken,
    formatRequestLabel,
    t,
}: {
    entries: ShiftActionHistoryItem[];
    formatDateTime: (value?: string) => string;
    formatActionTaken: (entry: ShiftActionHistoryItem) => string;
    formatRequestLabel?: (requestNumber: number) => string;
    t: (key: string, options?: Record<string, unknown>) => string;
}) {
    if (entries.length === 0) {
        return (
            <p className="text-sm text-muted-foreground py-1">
                {t("attendance.approval_history_no_updates")}
            </p>
        );
    }

    return (
        <ol className="space-y-4">
            {entries.map((entry, index) => (
                <li key={entry._id} className="relative pl-5">
                    <span
                        className="absolute left-0 top-1.5 size-2 rounded-full bg-primary"
                        aria-hidden
                    />
                    {index < entries.length - 1 && (
                        <span
                            className="absolute left-[3px] top-4 bottom-[-16px] w-px bg-border"
                            aria-hidden
                        />
                    )}
                    <div className="space-y-1 text-sm">
                        <p className="font-medium text-muted-foreground">
                            {formatDateTime(entry.performedAt)}
                        </p>
                        <p>
                            <span className="text-muted-foreground">
                                {t("attendance.approval_history_change_label")}:{" "}
                            </span>
                            <span className="font-medium">{formatActionTaken(entry)}</span>
                        </p>
                        {entry.remark && (
                            <p>
                                <span className="text-muted-foreground">
                                    {isApprovalHistoryRevokeEntry(entry)
                                        ? t("penalty.revoke_reason") || "Revoke reason"
                                        : t("attendance.approval_reject_reason")}
                                    :{" "}
                                </span>
                                <span>{entry.remark}</span>
                            </p>
                        )}
                        {entry.linkedFromRequestNumber != null && (
                            <p className="text-xs text-muted-foreground">
                                {t("attendance.approval_history_via_request", {
                                    request:
                                        formatRequestLabel?.(entry.linkedFromRequestNumber) ??
                                        entry.linkedFromRequestLabel ??
                                        `Request ${entry.linkedFromRequestNumber}`,
                                })}
                            </p>
                        )}
                        <p className="text-muted-foreground">
                            {t("attendance.approval_shift_action_changed_by")}{" "}
                            <span className="text-foreground">
                                {formatApprovalActorDisplay(
                                    t,
                                    entry.performedByName,
                                    entry.performedByUserType
                                )}
                            </span>
                        </p>
                    </div>
                </li>
            ))}
        </ol>
    );
}

export default function AttendanceApprovalShiftHistoryAccordion({
    groups,
    formatDateTime,
    formatActionTaken,
    formatRequestLabel,
    getTypeLabel,
    currentRequestId,
    scrollable = true,
    t,
}: Props) {
    const defaultOpenId =
        groups.find((group) => group.approvalRequestId === currentRequestId)?.approvalRequestId ??
        groups[0]?.approvalRequestId ??
        null;

    const [openId, setOpenId] = useState<string | null>(defaultOpenId);

    return (
        <div
            className={cn(
                "rounded-md border divide-y",
                scrollable && "max-h-[min(360px,50vh)] overflow-y-auto"
            )}
        >
            {groups.map((group) => {
                const isOpen = openId === group.approvalRequestId;
                return (
                    <Collapsible
                        key={group.approvalRequestId}
                        open={isOpen}
                        onOpenChange={(open) =>
                            setOpenId(open ? group.approvalRequestId : null)
                        }
                    >
                        <CollapsibleTrigger
                            className={cn(
                                "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40",
                                isOpen && "bg-muted/30"
                            )}
                        >
                            <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                    <span className="font-semibold">
                                        {group.requestNumber ??
                                            (Number(group.requestLabel.match(/\d+/)?.[0]) || 1)}
                                    </span>
                                    <span className="text-sm text-muted-foreground">
                                        {getTypeLabel(group.requestType)}
                                    </span>
                                    {group.entries.length > 0 && (
                                        <span className="text-xs text-muted-foreground">
                                            ({group.entries.length}{" "}
                                            {t("attendance.approval_history_updates_count")})
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                                    <span>
                                        <span className="font-medium text-foreground/80">
                                            {t("attendance.approval_scheduled_time")}:
                                        </span>{" "}
                                        {group.scheduledTime
                                            ? formatDateTime(group.scheduledTime)
                                            : "-"}
                                    </span>
                                    <span>
                                        <span className="font-medium text-foreground/80">
                                            {getAttendanceApprovalActualTimeLabel(
                                                t,
                                                group.requestType
                                            )}
                                            :
                                        </span>{" "}
                                        {group.actualTime
                                            ? formatDateTime(group.actualTime)
                                            : "-"}
                                    </span>
                                </div>
                            </div>
                            <ChevronDown
                                className={cn(
                                    "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                                    isOpen && "rotate-180"
                                )}
                            />
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            <div className="border-t bg-muted/15 px-4 py-4">
                                <AttendanceApprovalHistoryTimeline
                                    entries={group.entries}
                                    formatDateTime={formatDateTime}
                                    formatActionTaken={formatActionTaken}
                                    formatRequestLabel={formatRequestLabel}
                                    t={t}
                                />
                            </div>
                        </CollapsibleContent>
                    </Collapsible>
                );
            })}
        </div>
    );
}
