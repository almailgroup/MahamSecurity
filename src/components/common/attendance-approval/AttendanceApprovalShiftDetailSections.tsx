"use client";

import {
    ShiftActionHistoryGroup,
    ShiftActionHistoryItem,
    ShiftActionContextPayload,
} from "@/actions/attendanceApprovalAction";
import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import AttendanceApprovalShiftHistoryAccordion, {
    AttendanceApprovalHistoryTimeline,
} from "@/components/common/attendance-approval/AttendanceApprovalShiftHistoryAccordion";
import {
    formatApprovalRequestLabel,
    formatHistoryActionTakenLabel,
} from "@/helpers/attendanceApprovalActionUiHelper";
import { getAttendanceApprovalTypeLabel } from "@/helpers/attendanceApprovalTypeHelper";
import { formatAttendanceCheckInOutDateTime } from "@/helpers/timezoneHelper";
import { cn } from "@/lib/utils";
import { ClipboardList, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type Props = {
    shiftContext?: ShiftActionContextPayload | null;
    requestActionHistory?: ShiftActionHistoryItem[];
    shiftActionHistoryByRequest?: ShiftActionHistoryGroup[];
    currentRequestId?: string;
    companyTimezone: string;
    guardNameFallback?: string;
    actualTimeFallback?: string;
    isShiftContextLoading?: boolean;
    t: (key: string) => string;
    panelVariant?: "default" | "highlight";
    compactHistory?: boolean;
    showExistingActions?: boolean;
    showRequestActionHistory?: boolean;
    showActionHistory?: boolean;
    collapseHistoryPanel?: boolean;
    historyPanelDefaultOpen?: boolean;
    scrollableHistory?: boolean;
};

export default function AttendanceApprovalShiftDetailSections({
    shiftContext,
    requestActionHistory,
    shiftActionHistoryByRequest,
    currentRequestId,
    companyTimezone,
    guardNameFallback,
    actualTimeFallback,
    isShiftContextLoading = false,
    t,
    panelVariant = "default",
    compactHistory = false,
    showExistingActions = true,
    showRequestActionHistory = true,
    showActionHistory = true,
    collapseHistoryPanel = false,
    historyPanelDefaultOpen = true,
    scrollableHistory = true,
}: Props) {
    const [historyOpen, setHistoryOpen] = useState(historyPanelDefaultOpen);

    const formatDateTime = (value?: string) =>
        formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const formatActionTaken = (entry: ShiftActionHistoryItem) =>
        formatHistoryActionTakenLabel(t, entry);

    const requestHistoryEntries = requestActionHistory ?? [];
    const shiftHistoryGroups = (shiftActionHistoryByRequest ?? []).filter(
        (group) => (group.entries?.length ?? 0) > 0
    );

    const requestHistorySection =
        showRequestActionHistory && requestHistoryEntries.length > 0 ? (
            <div className="space-y-3">
                <h3 className={cn("font-semibold", compactHistory ? "text-sm" : "text-base")}>
                    {t("attendance.approval_shift_action_history_request")}
                </h3>
                <div className="rounded-lg border bg-muted/10 px-4 py-4">
                    <AttendanceApprovalHistoryTimeline
                        entries={requestHistoryEntries}
                        formatDateTime={formatDateTime}
                        formatActionTaken={formatActionTaken}
                        formatRequestLabel={(requestNumber) =>
                            formatApprovalRequestLabel(t, requestNumber)
                        }
                        t={t}
                    />
                </div>
            </div>
        ) : null;

    const shiftHistoryAccordion =
        showActionHistory && shiftHistoryGroups.length > 0 ? (
            <AttendanceApprovalShiftHistoryAccordion
                groups={shiftHistoryGroups}
                formatDateTime={formatDateTime}
                formatActionTaken={formatActionTaken}
                formatRequestLabel={(requestNumber) => formatApprovalRequestLabel(t, requestNumber)}
                getTypeLabel={(type) => getAttendanceApprovalTypeLabel(t, type)}
                currentRequestId={currentRequestId}
                scrollable={scrollableHistory}
                t={t}
            />
        ) : null;

    const shiftHistorySection = shiftHistoryAccordion ? (
        <div className="space-y-3">
            <h3 className={cn("font-semibold", compactHistory ? "text-sm" : "text-base")}>
                {t("attendance.approval_shift_action_history_shift")}
            </h3>
            {shiftHistoryAccordion}
        </div>
    ) : null;

    const historyContent =
        requestHistorySection || shiftHistorySection ? (
            <div className="space-y-4">
                {requestHistorySection}
                {shiftHistorySection}
            </div>
        ) : null;

    return (
        <div className="space-y-4">
            {showExistingActions && (
                <AttendanceApprovalExistingActionsSection
                    isLoading={isShiftContextLoading}
                    shiftContext={shiftContext}
                    companyTimezone={companyTimezone}
                    guardNameFallback={guardNameFallback}
                    actualTimeFallback={actualTimeFallback}
                    t={t}
                    variant={panelVariant}
                />
            )}

            {historyContent &&
                (collapseHistoryPanel ? (
                    <Collapsible
                        open={historyOpen}
                        onOpenChange={setHistoryOpen}
                        className="rounded-xl border bg-muted/20"
                    >
                        <CollapsibleTrigger
                            className={cn(
                                "flex w-full items-center justify-between gap-3 px-3 py-4 text-left transition-colors hover:bg-muted/30 sm:px-5",
                                historyOpen && "border-b border-border"
                            )}
                        >
                            <div className="flex min-w-0 items-center gap-2">
                                <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
                                <h3 className="text-sm font-semibold text-foreground">
                                    {t("attendance.approval_shift_action_history_shift")}
                                </h3>
                            </div>
                            <ChevronDown
                                className={cn(
                                    "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                                    historyOpen && "rotate-180"
                                )}
                            />
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                            <div
                                className={cn(
                                    "px-3 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-4",
                                    compactHistory && "px-2 pb-3 pt-2 sm:px-3 sm:pb-4 sm:pt-3"
                                )}
                            >
                                {historyContent}
                            </div>
                        </CollapsibleContent>
                    </Collapsible>
                ) : (
                    historyContent
                ))}
        </div>
    );
}
