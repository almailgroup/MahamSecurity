"use client";

import { ShiftActionContextPayload } from "@/actions/attendanceApprovalAction";
import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import { cn } from "@/lib/utils";
import { Loader } from "lucide-react";

type PanelVariant = "default" | "highlight";

type Props = {
    isLoading: boolean;
    shiftContext?: ShiftActionContextPayload | null;
    companyTimezone: string;
    guardNameFallback?: string;
    actualTimeFallback?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    className?: string;
    variant?: PanelVariant;
    collapsible?: boolean;
    defaultOpen?: boolean;
};

const shellByVariant: Record<PanelVariant, string> = {
    default: "rounded-xl border bg-card px-3 py-4 sm:px-5 sm:py-5",
    highlight: "rounded-xl border bg-muted/20 px-3 py-4 sm:px-5 sm:py-5",
};

export default function AttendanceApprovalExistingActionsSection({
    isLoading,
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
    if (isLoading) {
        return (
            <div
                className={cn(
                    shellByVariant[variant],
                    "flex min-h-[9rem] flex-col items-center justify-center gap-3",
                    className
                )}
                aria-busy="true"
                aria-live="polite"
            >
                <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                    {t("attendance.approval_existing_shift_actions_loading")}
                </p>
            </div>
        );
    }

    if (!shiftContext?.displayableExistingActions?.length) {
        return null;
    }

    return (
        <AttendanceApprovalExistingActionsPanel
            shiftContext={shiftContext}
            companyTimezone={companyTimezone}
            guardNameFallback={guardNameFallback}
            actualTimeFallback={actualTimeFallback}
            t={t}
            className={className}
            variant={variant}
            collapsible={collapsible}
            defaultOpen={defaultOpen}
        />
    );
}
