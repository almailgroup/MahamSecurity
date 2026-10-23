"use client";

import React from "react";
import { useQuery } from "react-query";
import { useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { schedulingListApi } from "@/actions/schedulingAction";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import Loading from "@/components/common/loader";

interface GuardScheduleHistoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    guardId: string;
    guardName?: string;
    timezone?: string;
    t: (key: string) => string;
}

export function GuardScheduleHistoryModal({
    isOpen,
    onClose,
    guardId,
    guardName,
    timezone,
    t,
}: GuardScheduleHistoryModalProps) {
    const { data, isLoading } = useQuery(
        useMemo(() => ["guard-schedule-history", guardId], [guardId]),
        async () => {
            const response = await schedulingListApi({ assigneeId: guardId, limit: 0 });
            if (response?.status === 2) return null;
            return response;
        },
        {
            enabled: !!guardId && isOpen,
            refetchOnWindowFocus: false,
        }
    );

    const schedules = data?.data ?? [];

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) onClose();
            }}
        >
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {t("guard_module.site_assignment_history") || "Site Assignment History"}
                        {guardName ? ` - ${guardName}` : ""}
                    </DialogTitle>
                </DialogHeader>
                <div className="mt-6 space-y-4">
                    {isLoading ? (
                        <div className="flex justify-center py-8">
                            <Loading />
                        </div>
                    ) : schedules.length > 0 ? (
                        <div className="overflow-x-auto rounded-lg border border-border">
                            <table className="w-full text-sm text-left">
                                <thead className="border-b border-border bg-gray-50 dark:bg-[#1a1a1a] text-gray-500 dark:text-gray-400 uppercase text-xs tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3 font-semibold">#</th>
                                        <th className="px-4 py-3 font-semibold">{t("guard_module.site_name") || "Site Name"}</th>
                                        <th className="px-4 py-3 font-semibold">{t("guard_module.shift") || "Shift"}</th>
                                        <th className="px-4 py-3 font-semibold">{t("scheduling.from_date") || "From Date"}</th>
                                        <th className="px-4 py-3 font-semibold">{t("scheduling.to_date") || "To Date"}</th>
                                        <th className="px-4 py-3 font-semibold text-center">{t("guard_module.status") || "Status"}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {schedules.map((schedule: any, index: number) => (
                                        <tr key={schedule._id} className="border-b last:border-b-0 border-border hover:bg-muted/50 transition-colors">
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {index + 1}
                                            </td>
                                            <td className="px-4 py-3 font-medium max-w-[200px]">
                                                <TableTruncatedCell value={schedule.site?.name || "-"} />
                                            </td>
                                            <td className="px-4 py-3">
                                                {schedule.shift?.shiftName || "-"}
                                                {schedule.shift?.startTime && schedule.shift?.endTime && (
                                                    <span className="text-xs text-muted-foreground ml-1">
                                                        ({schedule.shift.startTime} - {schedule.shift.endTime})
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                {formatDateInTimezone(schedule.fromDate, timezone, "DD/MM/YYYY")}
                                            </td>
                                            <td className="px-4 py-3">
                                                {formatDateInTimezone(schedule.toDate, timezone, "DD/MM/YYYY")}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                {schedule.isCancel === 2 ? (
                                                    <Badge variant="danger">
                                                        {t("scheduling.cancelled") || "Cancelled"}
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="success">
                                                        {t("guard_module.active") || "Active"}
                                                    </Badge>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="text-center text-gray-500 py-8">
                            {t("guard_module.no_schedule_history") || "No scheduling history found."}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
