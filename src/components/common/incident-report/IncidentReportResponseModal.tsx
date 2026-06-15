"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import type { IncidentReportPayload, IncidentReportResponse } from "@/actions/incidentReportTypes";
import IncidentReportAttachments from "./IncidentReportAttachments";

interface IncidentReportResponseModalProps {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    t: (key: string) => string;
}

const formatAction = (action: IncidentReportResponse["action"], t: (key: string) => string) => {
    if (action === undefined || action === null || action === "") {
        return "-";
    }

    const actionMap: Record<string, string> = {
        "1": t("incident_report.action_pending"),
        "2": t("incident_report.action_in_progress"),
        "3": t("incident_report.action_resolved"),
        "4": t("incident_report.action_rejected"),
    };

    const actionKey = String(action);
    return actionMap[actionKey] || String(action);
};

const ResponseSection = ({
    title,
    responseData,
    t,
}: {
    title: string;
    responseData?: IncidentReportResponse;
    t: (key: string) => string;
}) => {
    const hasData =
        !!responseData &&
        (!!responseData.action || !!responseData.response || (responseData.document && responseData.document.length > 0));

    return (
        <div className="space-y-3">
            <h4 className="font-bold text-gray-500 dark:text-gray-400 text-sm tracking-wider uppercase">{title}</h4>
            {!hasData ? (
                <div className="bg-white dark:bg-background rounded-xl p-4 shadow-sm border border-border text-sm text-muted-foreground">
                    {t("incident_report.no_response_data")}
                </div>
            ) : (
                <div className="bg-white dark:bg-background rounded-xl p-4 shadow-sm border border-border space-y-4">
                    <div className="grid grid-cols-1 gap-3">
                        <div className="flex flex-col gap-1 border border-border rounded-md p-3">
                            <p className="text-sm font-medium text-muted-foreground">{t("incident_report.action")}</p>
                            <p className="text-sm break-words">{formatAction(responseData?.action, t)}</p>
                        </div>
                        <div className="flex flex-col gap-1 border border-border rounded-md p-3">
                            <p className="text-sm font-medium text-muted-foreground">{t("incident_report.response")}</p>
                            <p className="text-sm break-words whitespace-pre-wrap">{responseData?.response || "-"}</p>
                        </div>
                        <div className="flex flex-col gap-2 border border-border rounded-md p-3">
                            <p className="text-sm font-medium text-muted-foreground">
                                {t("incident_report.documents_attachments")}
                            </p>
                            <IncidentReportAttachments documents={responseData?.document} t={t} />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const IncidentReportResponseModal = ({ open, close, report, t }: IncidentReportResponseModalProps) => {
    if (!open) return null;

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-2xl">
                <div className="flex items-center justify-between px-4 py-4 bg-white dark:bg-background border-b shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={close} className="-ml-1">
                        <ChevronLeft size={20} />
                    </Button>
                    <span className="font-bold text-lg">{t("incident_report.response_details")}</span>
                    <div className="w-8" />
                </div>

                <div className="overflow-y-auto flex-1 p-4 custom-scrollbar space-y-6">
                    <ResponseSection
                        title={t("incident_report.site_response")}
                        responseData={report?.siteResponse}
                        t={t}
                    />
                    <ResponseSection
                        title={t("incident_report.company_response")}
                        responseData={report?.companyResponse}
                        t={t}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportResponseModal;
