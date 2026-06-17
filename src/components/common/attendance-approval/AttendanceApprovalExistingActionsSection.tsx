"use client";

import { ShiftActionContextPayload } from "@/actions/attendanceApprovalAction";
import AttendanceApprovalExistingActionsPanel from "@/components/common/attendance-approval/AttendanceApprovalExistingActionsPanel";
import { Loader } from "lucide-react";

type Props = {
    isLoading: boolean;
    shiftContext?: ShiftActionContextPayload | null;
    companyTimezone: string;
    guardNameFallback?: string;
    actualTimeFallback?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    className?: string;
};

const panelShellClass =
    "rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-4 sm:px-5 sm:py-5 dark:border-amber-500/40 dark:bg-amber-950/40";

export default function AttendanceApprovalExistingActionsSection({
    isLoading,
    shiftContext,
    companyTimezone,
    guardNameFallback,
    actualTimeFallback,
    t,
    className = "",
}: Props) {
    if (isLoading) {
        return (
            <div
                className={`${panelShellClass} flex min-h-[9rem] flex-col items-center justify-center gap-3 ${className}`}
                aria-busy="true"
                aria-live="polite"
            >
                <Loader className="h-6 w-6 animate-spin text-amber-700 dark:text-amber-300" />
                <p className="text-sm text-amber-800 dark:text-amber-200/90">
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
        />
    );
}
