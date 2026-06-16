"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import IncidentReportViewDetails from "./IncidentReportViewDetails";

interface IncidentReportViewResponseModalProps {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    t: (key: string) => string;
    companyTimezone: string;
    showSiteName?: boolean;
}

const IncidentReportViewResponseModal = ({
    open,
    close,
    report,
    t,
    companyTimezone,
    showSiteName = true,
}: IncidentReportViewResponseModalProps) => {
    if (!open || !report) return null;

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-2xl">
                <div className="flex items-center justify-between px-4 py-4 bg-white dark:bg-background border-b shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={close} className="-ml-1">
                        <ChevronLeft size={20} />
                    </Button>
                    <span className="font-bold text-lg">{t("incident_report.report_details")}</span>
                    <div className="w-8" />
                </div>

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    <IncidentReportViewDetails
                        report={report}
                        t={t}
                        companyTimezone={companyTimezone}
                        showSiteName={showSiteName}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportViewResponseModal;
