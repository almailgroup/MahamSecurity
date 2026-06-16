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
            className={`rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-4 sm:px-5 sm:py-5 space-y-3 sm:space-y-4 dark:border-amber-500/40 dark:bg-amber-950/40 ${className}`}
        >
            <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                {t("attendance.approval_existing_shift_actions_title")}
            </h3>

            <div className="grid grid-cols-1 gap-2 text-sm text-amber-900 dark:text-amber-100 sm:grid-cols-2 lg:grid-cols-3">
                <div className="min-w-0 break-words">
                    <span className="text-amber-700 dark:text-amber-300/80">{t("attendance.guard_name")}: </span>
                    <span className="font-medium">{shiftContext.guardName || guardNameFallback || "-"}</span>
                </div>
                <div className="min-w-0 break-words">
                    <span className="text-amber-700 dark:text-amber-300/80">{t("attendance.approval_shift_date")}: </span>
                    <span className="font-medium">{shiftDateLabel}</span>
                </div>
                <div className="min-w-0 break-words sm:col-span-2 lg:col-span-1">
                    <span className="text-amber-700 dark:text-amber-300/80">{t("attendance.approval_shift_name")}: </span>
                    <span className="font-medium">{shiftContext.shiftName || "-"}</span>
                </div>
            </div>

            <div className="space-y-2 sm:hidden">
                {displayableExistingActions.map((item) => (
                    <div
                        key={item.approvalRequestId}
                        className="rounded-md border border-amber-200 bg-amber-100/50 p-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-100"
                    >
                        <div className="grid grid-cols-1 gap-1.5">
                            <div className="break-words">
                                <span className="font-medium text-amber-800 dark:text-amber-200/90">
                                    {t("attendance.approval_request_column")}:{" "}
                                </span>
                                {formatApprovalRequestLabel(
                                    t,
                                    item.requestNumber ??
                                        (Number(item.requestLabel.match(/\d+/)?.[0]) || 1)
                                )}
                            </div>
                            <div className="break-words">
                                <span className="font-medium text-amber-800 dark:text-amber-200/90">
                                    {t("attendance.approval_action_column")}:{" "}
                                </span>
                                {formatDisplayApprovalActionLabel(t, item)}
                            </div>
                            <div className="break-words">
                                <span className="font-medium text-amber-800 dark:text-amber-200/90">
                                    {t("attendance.approval_by_column")}:{" "}
                                </span>
                                {item.performedByName || "-"}
                            </div>
                            <div className="break-words">
                                <span className="font-medium text-amber-800 dark:text-amber-200/90">
                                    {t("attendance.approval_datetime_column")}:{" "}
                                </span>
                                {item.performedAt ? formatDateTime(item.performedAt) : "-"}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="hidden sm:block rounded-md border border-amber-200 dark:border-amber-500/40 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[32rem] text-sm text-amber-950 dark:text-amber-100">
                        <thead className="bg-amber-100 dark:bg-amber-900/60 border-b border-amber-200 dark:border-amber-500/40">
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
                                <tr
                                    key={item.approvalRequestId}
                                    className="border-t border-amber-200 dark:border-amber-500/30"
                                >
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

            <p className="text-sm text-amber-800 dark:text-amber-200/90 break-words">
                {shiftContext.warningMessageKey
                    ? t(shiftContext.warningMessageKey)
                    : t("attendance.approval_existing_shift_actions_help")}
            </p>
        </div>
    );
}
