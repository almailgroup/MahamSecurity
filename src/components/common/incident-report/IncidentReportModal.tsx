"use client";

import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import type { GuardOption } from "@/components/common/guard/GuardSearchSelect";
import IncidentReportForm from "./IncidentReportForm";
import IncidentReportModalFooter from "./IncidentReportModalFooter";

interface IncidentReportModalProps {
    open: boolean;
    close: () => void;
    editData?: IncidentReportPayload | null;
    siteId: string;
    companyId: string;
    companyName: string;
    userId: string;
    guards: GuardOption[];
    guardsLoading?: boolean;
    t: (key: string) => string;
    onSuccess: () => void;
}

const IncidentReportModal = ({
    open,
    close,
    editData,
    siteId,
    companyId,
    companyName,
    userId,
    guards,
    guardsLoading = false,
    t,
    onSuccess,
}: IncidentReportModalProps) => {
    const [submitState, setSubmitState] = useState({
        btnLoading: false,
        isSubmitDisabled: true,
        isEditing: Boolean(editData?._id),
    });

    if (!open) return null;

    const isEditing = Boolean(editData?._id);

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
                    <span className="font-bold text-lg">
                        {isEditing ? t("incident_report.edit_report") : t("incident_report.add_report")}
                    </span>
                    <div className="w-8" />
                </div>

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    <IncidentReportForm
                        key={editData?._id || "new-incident-report"}
                        editData={editData}
                        siteId={siteId}
                        companyId={companyId}
                        companyName={companyName}
                        userId={userId}
                        guards={guards}
                        guardsLoading={guardsLoading}
                        t={t}
                        onSuccess={handleSuccess}
                        hideSubmitButton
                        onSubmitStateChange={setSubmitState}
                    />
                </div>

                <IncidentReportModalFooter
                    isEditing={submitState.isEditing}
                    isLoading={submitState.btnLoading}
                    disabled={submitState.isSubmitDisabled}
                    t={t}
                />
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportModal;
