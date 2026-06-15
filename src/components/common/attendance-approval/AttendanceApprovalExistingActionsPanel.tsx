"use client";

import { ShiftActionContextPayload } from "@/actions/attendanceApprovalAction";
import {
    formatApprovalRequestLabel,
    formatDisplayApprovalActionLabel,
    sortDisplayableActionsByRequestOrder,
} from "@/helpers/attendanceApprovalActionUiHelper";
import { formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";

type Props = {
    shiftContext: ShiftActionContextPayload;
    companyTimezone: string;
    guardNameFallback?: string;
    actualTimeFallback?: string;
    t: (key: string, options?: Record<string, unknown>) => string;
    className?: string;
};

export default function AttendanceApprovalExistingActionsPanel({
    shiftContext,
    companyTimezone,
    guardNameFallback,
    actualTimeFallback,
    t,
    className = "",
}: Props) {
    const displayableExistingActions = sortDisplayableActionsByRequestOrder(
        shiftContext.displayableExistingActions ?? []
    );
    if (displayableExistingActions.length === 0) return null;

    const formatDateTime = (value?: string) => formatAttendanceCheckInOutDateTime(value, companyTimezone);

    const shiftDateLabel = shiftContext.shiftDate
        ? formatDateInTimezone(shiftContext.shiftDate, companyTimezone)
        : actualTimeFallback
          ? formatDateInTimezone(actualTimeFallback, companyTimezone)
          : "-";

    return (
        <div
            className={`rounded-xl border border-amber-200 bg-amber-50/60 px-5 py-5 space-y-4 dark:border-amber-500/40 dark:bg-amber-950/40 ${className}`}
        >
            <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                {t("attendance.approval_existing_shift_actions_title")}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm text-amber-900 dark:text-amber-100">
                <div>
                    <span className="text-amber-700 dark:text-amber-300/80">{t("attendance.guard_name")}: </span>
                    <span className="font-medium">{shiftContext.guardName || guardNameFallback || "-"}</span>
                </div>
                <div>
                    <span className="text-amber-700 dark:text-amber-300/80">{t("attendance.approval_shift_date")}: </span>
                    <span className="font-medium">{shiftDateLabel}</span>
                </div>
                <div>
                    <span className="text-amber-700 dark:text-amber-300/80">{t("attendance.approval_shift_name")}: </span>
                    <span className="font-medium">{shiftContext.shiftName || "-"}</span>
                </div>
            </div>

            <div className="rounded-md border border-amber-200 dark:border-amber-500/40 overflow-hidden">
                <div className="overflow-x-auto bg-amber-100 dark:bg-amber-900/60 border-b border-amber-200 dark:border-amber-500/40">
                    <table className="w-full table-fixed text-sm text-amber-950 dark:text-amber-100">
                        <thead>
                            <tr>
                                <th className="px-3 py-2 text-left font-medium w-[22%]">
                                    {t("attendance.approval_request_column")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium w-[22%]">
                                    {t("attendance.approval_action_column")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium w-[26%]">
                                    {t("attendance.approval_by_column")}
                                </th>
                                <th className="px-3 py-2 text-left font-medium w-[30%]">
                                    {t("attendance.approval_datetime_column")}
                                </th>
                            </tr>
                        </thead>
                    </table>
                </div>
                <div
                    className="overflow-x-auto overflow-y-auto max-h-[min(180px,28vh)] overscroll-contain scrollbar-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                    <table className="w-full table-fixed text-sm">
                        <tbody>
                            {displayableExistingActions.map((item) => (
                                <tr
                                    key={item.approvalRequestId}
                                    className="border-t border-amber-200 dark:border-amber-500/30"
                                >
                                    <td className="px-3 py-2 w-[22%] align-top">
                                        {formatApprovalRequestLabel(
                                            t,
                                            item.requestNumber ??
                                                (Number(item.requestLabel.match(/\d+/)?.[0]) || 1)
                                        )}
                                    </td>
                                    <td className="px-3 py-2 w-[22%] align-top">
                                        {formatDisplayApprovalActionLabel(t, item)}
                                    </td>
                                    <td className="px-3 py-2 w-[26%] align-top">
                                        {item.performedByName || "-"}
                                    </td>
                                    <td className="px-3 py-2 w-[30%] align-top">
                                        {item.performedAt ? formatDateTime(item.performedAt) : "-"}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <p className="text-sm text-amber-800 dark:text-amber-200/90">
                {shiftContext.warningMessageKey
                    ? t(shiftContext.warningMessageKey)
                    : t("attendance.approval_existing_shift_actions_help")}
            </p>
        </div>
    );
}
