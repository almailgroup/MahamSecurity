"use client";

import type { ManualEntryHistoryGroup, ManualEntryHistoryItem } from "@/actions/manualEntryAction";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { formatApprovalActorDisplay } from "@/helpers/attendanceApprovalActionUiHelper";
import {
    formatManualEntryRequestStatusLabel,
    getManualEntryStatusBadgeClassName,
    getManualEntryStatusBadgeVariant,
    resolveManualEntryRequestDisplayStatus,
} from "@/helpers/manualEntryShiftHelper";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

function ManualEntryRequestStatusBadge({
    group,
    t,
}: {
    group: Pick<ManualEntryHistoryGroup, "status" | "displayStatus">;
    t: (key: string, options?: Record<string, unknown>) => string;
}) {
    if (group.displayStatus == null && group.status == null) {
        return null;
    }

    const displayStatus = resolveManualEntryRequestDisplayStatus(group);

    return (
        <Badge
            variant={getManualEntryStatusBadgeVariant(displayStatus)}
            className={cn(
                "shrink-0 whitespace-nowrap normal-case",
                getManualEntryStatusBadgeClassName(displayStatus)
            )}
        >
            {formatManualEntryRequestStatusLabel(t, displayStatus)}
        </Badge>
    );
}

type Props = {
    groups: ManualEntryHistoryGroup[];
    formatDateTime: (value?: string) => string;
    formatActionTaken: (entry: ManualEntryHistoryItem) => string;
    formatRequestLabel: (requestNumber: number) => string;
    getActionTypeLabel: (actionType?: number | null) => string;
    currentRequestId?: string;
    compact?: boolean;
    embedded?: boolean;
    t: (key: string, options?: Record<string, unknown>) => string;
};

export function ManualEntryHistoryTimeline({
    entries,
    formatDateTime,
    formatActionTaken,
    t,
}: {
    entries: ManualEntryHistoryItem[];
    formatDateTime: (value?: string) => string;
    formatActionTaken: (entry: ManualEntryHistoryItem) => string;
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
                                {t("attendance.approval_history_what_happened_label")}:{" "}
                            </span>
                            <span className="font-medium">{formatActionTaken(entry)}</span>
                        </p>
                        {entry.remark && (
                            <p>
                                <span className="text-muted-foreground">
                                    {t("attendance.approval_reject_reason")}:{" "}
                                </span>
                                <span>{entry.remark}</span>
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

export default function ManualEntryShiftHistoryAccordion({
    groups,
    formatDateTime,
    formatActionTaken,
    formatRequestLabel,
    getActionTypeLabel,
    currentRequestId,
    compact = false,
    embedded = false,
    t,
}: Props) {
    const defaultOpenId =
        groups.find((group) => group.manualEntryRequestId === currentRequestId)?.manualEntryRequestId ??
        groups[0]?.manualEntryRequestId ??
        null;

    const [openId, setOpenId] = useState<string | null>(defaultOpenId);

    if (groups.length === 0) return null;

    const accordionList = (
        <div
            className={cn(
                "rounded-md border divide-y overflow-y-auto",
                compact ? "max-h-[min(220px,32vh)]" : "max-h-[min(360px,50vh)]"
            )}
        >
            {groups.map((group) => {
                    const isOpen = openId === group.manualEntryRequestId;
                    return (
                        <Collapsible
                            key={group.manualEntryRequestId}
                            open={isOpen}
                            onOpenChange={(open) =>
                                setOpenId(open ? group.manualEntryRequestId : null)
                            }
                        >
                            <CollapsibleTrigger
                                className={cn(
                                    "flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40",
                                    isOpen && "bg-muted/30"
                                )}
                            >
                                <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <span className="font-semibold">
                                        {group.requestNumber ??
                                            (Number(String(group.requestLabel).match(/\d+/)?.[0]) || 1)}
                                    </span>
                                    <span className="text-sm text-muted-foreground">
                                        {getActionTypeLabel(group.actionType)}
                                    </span>
                                    <ManualEntryRequestStatusBadge group={group} t={t} />
                                    {group.supersededByRequestNumber != null && (
                                        <span className="text-xs text-muted-foreground">
                                            {t("attendance.manual_entry_superseded_by", {
                                                request: formatRequestLabel(group.supersededByRequestNumber),
                                            })}
                                        </span>
                                    )}
                                    {group.entries.length > 0 && (
                                        <span className="text-xs text-muted-foreground">
                                            (
                                            {t("attendance.approval_history_updates_count_label", {
                                                count: group.entries.length,
                                            })}
                                            )
                                        </span>
                                    )}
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
                                    <ManualEntryHistoryTimeline
                                        entries={group.entries}
                                        formatDateTime={formatDateTime}
                                        formatActionTaken={formatActionTaken}
                                        t={t}
                                    />
                                </div>
                            </CollapsibleContent>
                        </Collapsible>
                    );
                })}
        </div>
    );

    if (embedded) {
        return accordionList;
    }

    return (
        <div
            className={cn(
                "rounded-xl border bg-card space-y-3",
                compact ? "p-3" : "p-4 sm:p-6"
            )}
        >
            <h3 className={cn("font-semibold", compact ? "text-sm" : "text-base")}>
                {t("attendance.manual_entry_shift_action_history_title")}
            </h3>
            {accordionList}
        </div>
    );
}
