"use client";
import { FC } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { EmployeeActivationRequestPayload } from "@/actions/employeeActivationRequestAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { UserType } from "@/actions/clientCommon";
import {
    AccountDeleteStatus,
    getAccountDeleteAdminActionTooltip,
    getAccountDeleteCompanyActionTooltip,
    getAccountDeleteRequesterRoleLabel,
    getAccountDeleteSiteActionTooltip,
} from "@/helpers/accountDeleteRequestStatusHelper";

interface Props {
    open: boolean;
    close: () => void;
    viewData: EmployeeActivationRequestPayload | null;
    t: (key: string, options?: Record<string, string>) => string;
}

const statusVariant = (
    s: number
): "lightWarning" | "lightSuccess" | "lightDanger" | "lightPrimary" => {
    if (s === AccountDeleteStatus.APPROVED) return "lightSuccess";
    if (s === AccountDeleteStatus.REJECTED) return "lightDanger";
    if (s === AccountDeleteStatus.ESCALATED) return "lightPrimary";
    return "lightWarning";
};

const EmployeeActivationViewModal: FC<Props> = ({ open, close, viewData, t }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const statusLabel = (s: number) => {
        if (s === AccountDeleteStatus.APPROVED) return t("employee_activation_request.approved");
        if (s === AccountDeleteStatus.REJECTED) return t("employee_activation_request.rejected");
        if (s === AccountDeleteStatus.ESCALATED) return t("employee_activation_request.escalated");
        return t("employee_activation_request.pending");
    };

    const deleteRequestReason = (() => {
        if (!viewData) return null;
        const value = String(viewData.accountDeleteReason || "").trim();
        if (!value) return null;
        return {
            label:
                t("employee_activation_request.account_delete_reason") ||
                t("user.account_delete_reason") ||
                "Delete request reason",
            value,
        };
    })();

    const rejectReason = (() => {
        if (!viewData) return null;
        const value = String(
            viewData.adminRejectReason ||
                viewData.companyRejectReason ||
                viewData.siteRejectReason ||
                ""
        ).trim();
        if (!value) return null;
        return {
            label: t("employee_activation_request.reject_reason"),
            value,
        };
    })();

    const hideSiteSupervisorStatus = [
        UserType.SITE_MANAGEMENT,
        UserType.SITE_SUPERVISOR,
        UserType.COMPANY_ROLE,
    ].includes(Number(viewData?.requesterUserType));

    return (
        <Dialog open={open} onOpenChange={(v) => { if (!v) close(); }}>
            <DialogContent className="max-w-lg rounded-xl shadow-2xl border border-border bg-background">
                <DialogHeader className="border-b border-border pb-4">
                    <DialogTitle className="text-lg font-bold text-foreground">
                        {t("employee_activation_request.request_details")}
                    </DialogTitle>
                </DialogHeader>

                <div className="dialog-body px-6 py-4 space-y-4">

                    {/* Employee name + site */}
                    <div className="bg-card/50 rounded-xl p-4 border border-border/80 space-y-3">
                        <div className="grid grid-cols-2 gap-3 text-sm">
                            <div>
                                <span className="text-xs text-muted-foreground mb-1 block">
                                    {t("employee_activation_request.employee_name")}
                                </span>
                                <span className="font-semibold text-foreground">
                                    {viewData?.name || "-"}
                                </span>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground mb-1 block">
                                    {t("employee_activation_request.requester_role") || "Requester Role"}
                                </span>
                                <span className="font-semibold text-foreground">
                                    {getAccountDeleteRequesterRoleLabel(
                                        viewData?.requesterUserType,
                                        t
                                    )}
                                </span>
                            </div>
                            <div>
                                <span className="text-xs text-muted-foreground mb-1 block">
                                    {t("general_module.site")}
                                </span>
                                <span className="font-semibold text-foreground">
                                    {viewData?.siteName || "-"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Status grid */}
                    <div className="grid grid-cols-2 gap-3">
                        {viewData?.adminStatus == null ? (
                            <>
                        {!hideSiteSupervisorStatus && (
                        <div className="bg-card/50 rounded-lg p-3 border border-border/60 space-y-1">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                                {t("employee_activation_request.site_status")}
                            </span>
                            <Badge variant={statusVariant(viewData?.siteStatus ?? 1)}>
                                {statusLabel(viewData?.siteStatus ?? 1)}
                            </Badge>
                            {viewData && getAccountDeleteSiteActionTooltip(viewData, t) ? (
                                <p className="text-xs text-muted-foreground">
                                    {getAccountDeleteSiteActionTooltip(viewData, t)}
                                </p>
                            ) : null}
                        </div>
                        )}

                        {/* Company status */}
                        <div
                            className={`bg-card/50 rounded-lg p-3 border border-border/60 space-y-1 ${
                                hideSiteSupervisorStatus ? "col-span-2" : ""
                            }`}
                        >
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                                {t("employee_activation_request.company_status")}
                            </span>
                            <Badge variant={statusVariant(viewData?.companyStatus ?? 1)}>
                                {statusLabel(viewData?.companyStatus ?? 1)}
                            </Badge>
                            {viewData && getAccountDeleteCompanyActionTooltip(viewData, t) ? (
                                <p className="text-xs text-muted-foreground">
                                    {getAccountDeleteCompanyActionTooltip(viewData, t)}
                                </p>
                            ) : null}
                        </div>
                            </>
                        ) : (
                        <div className="bg-card/50 rounded-lg p-3 border border-border/60 space-y-1 col-span-2">
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block">
                                {t("employee_activation_request.admin_status") || "Admin Status"}
                            </span>
                            <Badge variant={statusVariant(viewData?.adminStatus ?? 1)}>
                                {statusLabel(viewData?.adminStatus ?? 1)}
                            </Badge>
                            {viewData && getAccountDeleteAdminActionTooltip(viewData, t) ? (
                                <p className="text-xs text-muted-foreground">
                                    {getAccountDeleteAdminActionTooltip(viewData, t)}
                                </p>
                            ) : null}
                        </div>
                        )}
                    </div>

                    {/* Request date */}
                    {viewData?.createdAt && (
                        <div className="text-sm text-muted-foreground">
                            <span>
                                {t("employee_activation_request.requested_on")}:{" "}
                                <span className="font-medium text-foreground">
                                    {formatDateInTimezone(viewData.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")}
                                </span>
                            </span>
                        </div>
                    )}

                    {rejectReason && (
                        <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-xl p-4">
                            <h4 className="text-sm font-bold text-rose-800 dark:text-rose-400">
                                {rejectReason.label}
                            </h4>
                            <p className="text-sm text-rose-700 dark:text-rose-300/95 mt-1 break-all">
                                {rejectReason.value}
                            </p>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default EmployeeActivationViewModal;
