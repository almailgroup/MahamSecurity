"use client";

import { type FC } from "react";
import { useQuery } from "react-query";
import { Loader } from "lucide-react";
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
            return response?.data ?? [];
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
                                    {/* Assigned To */}
                                    {(item.assignedToName || item.assignedTo?.name || item.assignTo?.name) && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[110px] text-muted-foreground">
                                                {t("ticket.assigned_to") || "Assigned To"}:
                                            </span>
                                            <span>
                                                {item.assignedToName ||
                                                    item.assignedTo?.name ||
                                                    item.assignTo?.name ||
                                                    "-"}
                                            </span>
                                        </div>
                                    )}

                                    {/* Role */}
                                    {(item.roleName || item.role?.roleName || item.assignTo?.roleName) && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[110px] text-muted-foreground">
                                                {t("ticket.assign_to_role_label") || "Role"}:
                                            </span>
                                            <span>
                                                {item.roleName ||
                                                    item.role?.roleName ||
                                                    item.assignTo?.roleName ||
                                                    "-"}
                                            </span>
                                        </div>
                                    )}

                                    {/* Assigned Users */}
                                    {(item.assignedUsers?.length > 0 || item.assignToUsers?.length > 0) && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[110px] text-muted-foreground">
                                                {t("ticket.assign_to_users_label") || "Users"}:
                                            </span>
                                            <span>
                                                {(item.assignedUsers || item.assignToUsers || [])
                                                    .map((u: any) => u?.name || u?.email || u)
                                                    .filter(Boolean)
                                                    .join(", ") || "-"}
                                            </span>
                                        </div>
                                    )}

                                    {/* Notes */}
                                    {(item.assignmentNotes || item.notes) && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[110px] text-muted-foreground">
                                                {t("ticket.assignment_notes") || "Notes"}:
                                            </span>
                                            <span className="text-muted-foreground">
                                                {item.assignmentNotes || item.notes}
                                            </span>
                                        </div>
                                    )}

                                    {/* Assigned At */}
                                    {(item.createdAt || item.assignedAt) && (
                                        <div className="flex items-start gap-2 text-sm">
                                            <span className="font-medium min-w-[110px] text-muted-foreground">
                                                {t("ticket.created_at") || "Date"}:
                                            </span>
                                            <span className="text-muted-foreground">
                                                {formatDateInTimezone(
                                                    item.createdAt || item.assignedAt,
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
