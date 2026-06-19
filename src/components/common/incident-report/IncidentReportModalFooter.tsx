"use client";

import { Loader } from "lucide-react";
import { Button } from "@/components/ui/button";

export const INCIDENT_REPORT_FORM_ID = "incident-report-form";

interface IncidentReportModalFooterProps {
    formId?: string;
    isEditing?: boolean;
    isLoading?: boolean;
    disabled?: boolean;
    t: (key: string) => string;
}

const IncidentReportModalFooter = ({
    formId = INCIDENT_REPORT_FORM_ID,
    isEditing = false,
    isLoading = false,
    disabled = false,
    t,
}: IncidentReportModalFooterProps) => {
    return (
        <div className="shrink-0 border-t bg-white dark:bg-background px-4 py-4">
            <Button
                type="submit"
                form={formId}
                disabled={disabled || isLoading}
                className="w-full font-bold bg-zinc-800 hover:bg-zinc-800/90 text-white dark:bg-zinc-700 dark:hover:bg-zinc-700/90"
            >
                {isLoading ? (
                    <>
                        <Loader className="w-4 h-4 animate-spin mr-2" />
                        {isEditing ? t("common.update") : t("common.submit")}
                    </>
                ) : isEditing ? (
                    t("incident_report.update_report")
                ) : (
                    t("common.submit")
                )}
            </Button>
        </div>
    );
};

export default IncidentReportModalFooter;
