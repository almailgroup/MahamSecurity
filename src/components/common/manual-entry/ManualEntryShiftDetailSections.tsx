"use client";

import type { ManualEntryHistoryGroup, ManualEntryShiftContextPayload } from "@/actions/manualEntryAction";
import AttendanceApprovalExistingActionsSection from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsSection";
import ManualEntryShiftHistoryAccordion from "@/components/common/manual-entry/ManualEntryShiftHistoryAccordion";
import ManualEntryShiftRequestsPanel from "@/components/common/manual-entry/ManualEntryShiftRequestsPanel";
import {
    formatManualEntryHistoryActionTaken,
    formatManualEntryHistoryActionTypeLabel,
    formatManualEntryRequestLabel,
} from "@/helpers/manualEntryActionUiHelper";
import { formatAttendanceCheckInOutDateTime } from "@/helpers/timezoneHelper";
import { ClipboardList, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
type Props = {
    shiftContext: ManualEntryShiftContextPayload | null | undefined;
    shiftActionHistoryByRequest: ManualEntryHistoryGroup[] | undefined;
    currentRequestId?: string;
    companyTimezone: string;
    guardNameFallback?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    panelVariant?: "default" | "highlight";
    helpTextKey?: string;
    compactHistory?: boolean;
    showActionHistory?: boolean;
    showAttendanceSelfieActions?: boolean;
    collapseRequestsPanel?: boolean;
    requestsPanelDefaultOpen?: boolean;
    collapseHistoryPanel?: boolean;
    historyPanelDefaultOpen?: boolean;
};

export default function ManualEntryShiftDetailSections({
    shiftContext,
    shiftActionHistoryByRequest,
    currentRequestId,
    companyTimezone,
    guardNameFallback,
    t,
    panelVariant = "default",
    helpTextKey,
    compactHistory = false,
    showActionHistory = true,
    showAttendanceSelfieActions = true,
    collapseRequestsPanel = false,
    requestsPanelDefaultOpen = true,
    collapseHistoryPanel = false,
    historyPanelDefaultOpen = true,
}: Props) {
    const [historyOpen, setHistoryOpen] = useState(historyPanelDefaultOpen);

    const formatDateTime = (value?: string) =>
        formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const historyAccordion =
        showActionHistory &&
        shiftActionHistoryByRequest &&
        shiftActionHistoryByRequest.length > 0 ? (
            <ManualEntryShiftHistoryAccordion
                groups={shiftActionHistoryByRequest}
                formatDateTime={formatDateTime}
                formatActionTaken={(entry) => formatManualEntryHistoryActionTaken(entry, t)}
                formatRequestLabel={(requestNumber) =>
                    formatManualEntryRequestLabel(t, requestNumber)
                }
                getActionTypeLabel={(actionType) =>
                    formatManualEntryHistoryActionTypeLabel(t, actionType)
                }
                currentRequestId={currentRequestId}
                compact={compactHistory}
                embedded={collapseHistoryPanel}
                t={t}
            />
        ) : null;

    return (
        <div className="space-y-4">
            {showAttendanceSelfieActions ? (
                <AttendanceApprovalExistingActionsSection
                    isLoading={false}
                    shiftContext={shiftContext?.attendanceShiftContext ?? null}
                    companyTimezone={companyTimezone}
                    guardNameFallback={guardNameFallback}
                    t={t}
                    variant={panelVariant === "highlight" ? "highlight" : "default"}
                    collapsible={collapseRequestsPanel}
                    defaultOpen={false}
                />
            ) : null}
            {shiftContext && (
                <ManualEntryShiftRequestsPanel
                    shiftContext={shiftContext}
                    companyTimezone={companyTimezone}
                    guardNameFallback={guardNameFallback}
                    t={t}
                    variant={panelVariant}
                    helpTextKey={helpTextKey}
                    collapsible={collapseRequestsPanel}
                    defaultOpen={requestsPanelDefaultOpen}
                />
            )}
            {historyAccordion &&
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
                                    {t("attendance.manual_entry_shift_action_history_title")}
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
                            <div className="px-3 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-4">
                                {historyAccordion}
                            </div>
                        </CollapsibleContent>
                    </Collapsible>
                ) : (
                    historyAccordion
                ))}
        </div>
    );
}
