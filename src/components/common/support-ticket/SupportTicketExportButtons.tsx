"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { toast } from "react-toastify";
import moment from "moment";
import { ExportFormat } from "@/actions/clientCommon";
import { exportSupportTicketApi } from "@/actions/supportTicketAction";

export type SupportTicketExportParams = {
    search?: string;
    status?: string;
    userType?: string;
    fromDate?: string;
    toDate?: string;
    reviewStatus?: string;
};

type SupportTicketExportButtonsProps = {
    t: (key: string) => string;
    params: SupportTicketExportParams;
    hasData?: boolean;
};

const SupportTicketExportButtons = ({
    t,
    params,
    hasData = true,
}: SupportTicketExportButtonsProps) => {
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

    if (!hasData) {
        return null;
    }

    const handleExport = async (exportType: ExportFormat) => {
        const isExcel = exportType === ExportFormat.EXCEL;
        try {
            isExcel ? setIsDownloadingExcel(true) : setIsDownloadingPdf(true);
            const response = await exportSupportTicketApi(params, exportType);
            if (!response || response.error) {
                toast.error(
                    isExcel
                        ? t("common.download_excel_error") || "Error downloading Excel"
                        : t("common.download_pdf_error") || "Error downloading PDF"
                );
                return;
            }

            const extension = isExcel ? "xlsx" : "pdf";
            const mimeType = isExcel
                ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                : "application/pdf";
            const blob = new Blob([new Uint8Array(response)], { type: mimeType });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `support-ticket-report-${moment().format("YYYYMMDDHHmmss")}.${extension}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast.success(t("common.download_success") || "Report downloaded successfully");
        } catch (error) {
            console.error(error);
            toast.error(
                isExcel
                    ? t("common.download_excel_error") || "Error downloading Excel"
                    : t("common.download_pdf_error") || "Error downloading PDF"
            );
        } finally {
            isExcel ? setIsDownloadingExcel(false) : setIsDownloadingPdf(false);
        }
    };

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleExport(ExportFormat.EXCEL)}
                disabled={isDownloadingExcel}
            >
                <Download className="mr-2 h-4 w-4" />
                {isDownloadingExcel
                    ? t("common.downloading") || "Downloading..."
                    : t("common.export_excel") || "Export Excel"}
            </Button>
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleExport(ExportFormat.PDF)}
                disabled={isDownloadingPdf}
            >
                <Download className="mr-2 h-4 w-4" />
                {isDownloadingPdf
                    ? t("common.downloading") || "Downloading..."
                    : t("common.export_pdf") || "Export PDF"}
            </Button>
        </>
    );
};

export default SupportTicketExportButtons;
