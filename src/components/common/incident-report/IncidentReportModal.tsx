"use client";

import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import Footer from "@/components/layout/Footer";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import type { GuardOption } from "@/components/common/guard/GuardSearchSelect";
import IncidentReportForm from "./IncidentReportForm";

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
                        editData={editData}
                        siteId={siteId}
                        companyId={companyId}
                        companyName={companyName}
                        userId={userId}
                        guards={guards}
                        guardsLoading={guardsLoading}
                        t={t}
                        onSuccess={handleSuccess}
                    />
                </div>

                {/*
                Guard frontend page-specific footer (plain copyright bar):
                <footer className="border-t px-4 py-3 text-center text-xs text-muted-foreground shrink-0 bg-white dark:bg-background">
                    <p>
                        Copyright {new Date().getFullYear()} © Elaunch Solution Pvt. Ltd
                    </p>
                </footer>
                */}
                <Footer className="lg:ms-0 shrink-0" />
            </DialogContent>
        </Dialog>
    );
};

export default IncidentReportModal;
