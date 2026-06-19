"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import {
    resolveIncidentReportResponse,
    type IncidentReportResponseOwner,
} from "@/lib/incidentReportResponseModel";
import IncidentReportResponseForm from "./IncidentReportResponseForm";
import IncidentReportResponseSection from "./IncidentReportResponseSection";
import { hasIncidentReportResponse, isIncidentReportClosedByCompany } from "./incidentReportStatus";

interface IncidentReportResponseModalProps {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    responseOwner: IncidentReportResponseOwner;
    t: (key: string) => string;
    onSuccess: () => void;
}

const IncidentReportResponseModal = ({
    open,
    close,
    report,
    responseOwner,
    t,
    onSuccess,
}: IncidentReportResponseModalProps) => {
    if (!open || !report) return null;

    const responseData = resolveIncidentReportResponse(report, responseOwner);
    const isClosedByCompany = isIncidentReportClosedByCompany(report);
    const hasResponse = hasIncidentReportResponse(responseData);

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

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    {isClosedByCompany ? (
                        <>
                            <p className="text-sm text-muted-foreground mb-4">
                                {t("incident_report.closed_by_company_no_response")}
                            </p>
                            {hasResponse ? (
                                <IncidentReportResponseSection
                                    title={
                                        responseOwner === "site"
                                            ? t("incident_report.site_response")
                                            : t("incident_report.company_response")
                                    }
                                    response={responseData}
                                    t={t}
                                />
                            ) : null}
                        </>
                    ) : (
                        <IncidentReportResponseForm
                            key={`${report._id}-${responseOwner}`}
                            incidentReportId={report._id}
                            responseData={responseData}
                            t={t}
                            onSuccess={handleSuccess}
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportResponseModal;
