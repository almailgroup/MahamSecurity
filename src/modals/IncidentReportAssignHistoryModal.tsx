"use client";

import { type FC } from "react";
import { useQuery } from "react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ModalLoader } from "@/components/common/loader2";
import { handleApiError } from "@/lib/validation";
import { getIncidentAssignmentHistoryApi } from "@/actions/incidentReportAction";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";

interface Props {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    t: (key: string) => string;
}

const IncidentReportAssignHistoryModal: FC<Props> = ({ open, close, report, t }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const { data: historyData, isFetching } = useQuery(
        ["incident-assign-history", report?._id],
        async () => {
            const response = await getIncidentAssignmentHistoryApi(report!._id as string);
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            const data = response?.data ?? [];
            return data;
        },
        {
            enabled: open && !!report?._id,
            refetchOnWindowFocus: false,
        }
    );

    const history: any[] = historyData ?? [];

    return (
        <Dialog open={open} onOpenChange={(v) => !v && close()}>
            <DialogContent className="sm:max-w-[550px] max-h-[90vh] flex flex-col overflow-hidden p-0">
                <DialogHeader className="px-6 pt-5 pb-4 border-b border-border flex-shrink-0">
                    <DialogTitle>
                        {t("incident_report.assignment_history") || "Assignment History"}
                    </DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-4">
                    {isFetching ? (
                        <ModalLoader />
                    ) : history.length === 0 ? (
                        <div className="py-10 text-center text-muted-foreground text-sm">
                            {t("incident_report.no_assignment_history") || "No assignment history found"}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {history.map((item: any, index: number) => (
                                <div
                                    key={item._id || index}
                                    className="rounded-lg border border-border bg-muted/30 p-4 space-y-2"
                                >
                                    {/* Assigned By */}
                                    {item.assignedBy?.name && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[130px] text-muted-foreground">
                                                {t("ticket.assigned_by") || "Assigned By"}:
                                            </span>
                                            <span>{item.assignedBy.name}</span>
                                        </div>
                                    )}

                                    {/* Assigned To */}
                                    {item.assignedTo?.length > 0 && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[130px] text-muted-foreground">
                                                {t("ticket.assigned_to") || "Assigned To"}:
                                            </span>
                                            <span>
                                                {(() => {
                                                    const names = item.assignedTo
                                                        .map((user: any) => user?.name)
                                                        .filter(Boolean)
                                                        .join(", ");
                                                    const roleName = item.assignedToRoleName?.trim();
                                                    if (roleName && names) return `${roleName} - ${names}`;
                                                    return names || roleName || "-";
                                                })()}
                                            </span>
                                        </div>
                                    )}

                                    {/* Action */}
                                    {item.action && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[130px] text-muted-foreground">
                                                {t("ticket.action") || "Action"}:
                                            </span>
                                            <span className="capitalize">{item.action}</span>
                                        </div>
                                    )}

                                    {/* Notes */}
                                    {item.assignmentNotes && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[130px] text-muted-foreground">
                                                {t("ticket.assignment_notes") || "Notes"}:
                                            </span>
                                            <span className="text-muted-foreground">
                                                {item.assignmentNotes}
                                            </span>
                                        </div>
                                    )}

                                    {/* Created At */}
                                    {item.createdAt && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[130px] text-muted-foreground">
                                                {t("ticket.created_at") || "Date"}:
                                            </span>
                                            <span className="text-muted-foreground">
                                                {formatDateInTimezone(
                                                    item.createdAt,
                                                    companyTimezone,
                                                    "DD MMM YYYY, hh:mm A"
                                                )}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportAssignHistoryModal;
