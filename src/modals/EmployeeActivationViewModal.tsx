"use client";
import { FC } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserCircle, MapPin, AlertTriangle, Calendar, Building2 } from "lucide-react";
import { EmployeeActivationRequestPayload } from "@/actions/employeeActivationRequestAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import moment from "moment";

interface Props {
    open: boolean;
    close: () => void;
    viewData: EmployeeActivationRequestPayload | null;
    t: (key: string) => string;
}

const statusVariant = (s: number): "lightWarning" | "lightSuccess" | "lightDanger" =>
    s === 2 ? "lightSuccess" : s === 3 ? "lightDanger" : "lightWarning";

const EmployeeActivationViewModal: FC<Props> = ({ open, close, viewData, t }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isSite = adminData?.userType === UserType.SITES;

    const statusLabel = (s: number) => {
        if (s === 2) return t("employee_activation_request.approved");
        if (s === 3) return t("employee_activation_request.rejected");
        return t("employee_activation_request.pending");
    };

    return (
        <Dialog open={open} onOpenChange={(v) => { if (!v) close(); }}>
            <DialogContent className="max-w-lg rounded-xl shadow-2xl border border-border bg-background">
                <DialogHeader className="border-b border-border pb-4">
                    <DialogTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
                        <UserCircle className="w-5 h-5 text-primary" />
                        {t("employee_activation_request.request_details")}
                    </DialogTitle>
                </DialogHeader>

                <div className="dialog-body px-6 py-4 space-y-4">

                    {/* Employee name + site */}
                    <div className="bg-card/50 rounded-xl p-4 border border-border/80 space-y-3">
                        <div className="grid grid-cols-2 gap-3 text-sm">
                            <div>
                                <span className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                                    <UserCircle className="w-3 h-3" />
                                    {t("employee_activation_request.employee_name")}
                                </span>
                                <span className="font-semibold text-foreground">
                                    {viewData?.name || "-"}
                                </span>
                            </div>
                            <div>
                                <span className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                                    <MapPin className="w-3 h-3" />
                                    {t("general_module.site")}
                                </span>
                                <span className="font-semibold text-foreground">
                                    {viewData?.siteName || "-"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Status grid — site status always shown, company status always shown (read-only for site) */}
                    <div className="grid grid-cols-2 gap-3">
                        {/* Site status */}
                        <div className="bg-card/50 rounded-lg p-3 border border-border/60 space-y-1">
                            <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                <MapPin className="w-3 h-3" />
                                {t("employee_activation_request.site_status")}
                            </span>
                            <Badge variant={statusVariant(viewData?.siteStatus ?? 1)}>
                                {statusLabel(viewData?.siteStatus ?? 1)}
                            </Badge>
                        </div>

                        {/* Company status — shown to everyone (read-only info for site user) */}
                        <div className="bg-card/50 rounded-lg p-3 border border-border/60 space-y-1">
                            <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                <Building2 className="w-3 h-3" />
                                {t("employee_activation_request.company_status")}
                            </span>
                            <Badge variant={statusVariant(viewData?.companyStatus ?? 1)}>
                                {statusLabel(viewData?.companyStatus ?? 1)}
                            </Badge>
                        </div>
                    </div>

                    {/* Request date */}
                    {viewData?.createdAt && (
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Calendar className="w-4 h-4" />
                            <span>
                                {t("employee_activation_request.requested_on")}:{" "}
                                <span className="font-medium text-foreground">
                                    {moment(viewData.createdAt).format("DD/MM/YYYY HH:mm")}
                                </span>
                            </span>
                        </div>
                    )}

                    {/* Site reject reason */}
                    {viewData?.siteStatus === 3 && viewData?.siteRejectReason && (
                        <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-xl p-4 flex gap-3 items-start">
                            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="text-sm font-bold text-rose-800 dark:text-rose-400">
                                    {t("employee_activation_request.site_reject_reason")}
                                </h4>
                                <p className="text-sm text-rose-700 dark:text-rose-300/95 mt-1 break-all">
                                    {viewData.siteRejectReason}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Company reject reason — shown to everyone */}
                    {viewData?.companyStatus === 3 && viewData?.companyRejectReason && (
                        <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40 rounded-xl p-4 flex gap-3 items-start">
                            <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                            <div>
                                <h4 className="text-sm font-bold text-rose-800 dark:text-rose-400">
                                    {t("employee_activation_request.company_reject_reason")}
                                </h4>
                                <p className="text-sm text-rose-700 dark:text-rose-300/95 mt-1 break-all">
                                    {viewData.companyRejectReason}
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* <div className="px-6 pb-6 pt-0">
                    <div className="border-t border-border pt-4 flex justify-end">
                        <Button variant= "outline" size="sm" onClick={close} className="px-6">
                            {t("common.close")}
                        </Button>
                    </div>
                </div> */}
            </DialogContent>
        </Dialog>
    );
};

export default EmployeeActivationViewModal;
