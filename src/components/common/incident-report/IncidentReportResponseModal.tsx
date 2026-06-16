"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import IncidentReportResponseForm from "./IncidentReportResponseForm";

interface IncidentReportResponseModalProps {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    t: (key: string) => string;
    isSiteContext: boolean;
    onSuccess: () => void;
}

const IncidentReportResponseModal = ({
    open,
    close,
    report,
    t,
    isSiteContext,
    onSuccess,
}: IncidentReportResponseModalProps) => {
    if (!open || !report) return null;

    const responseData = isSiteContext ? report.siteResponse : report.companyResponse;
    const responseTitle = isSiteContext
        ? t("incident_report.site_response")
        : t("incident_report.company_response");

    const handleSuccess = () => {
        onSuccess();
        close();
    };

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

                <div className="overflow-y-auto flex-1 p-4 custom-scrollbar space-y-4">
                    <h4 className="font-bold text-gray-500 dark:text-gray-400 text-sm tracking-wider uppercase">
                        {responseTitle}
                    </h4>
                    <IncidentReportResponseForm
                        incidentReportId={report._id}
                        isSiteContext={isSiteContext}
                        responseData={responseData}
                        t={t}
                        onSuccess={handleSuccess}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportResponseModal;
