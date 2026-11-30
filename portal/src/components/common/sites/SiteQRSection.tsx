"use client";

import { useState, useRef } from "react";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { QrCode, RefreshCw, Calendar, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardTitle } from "@/components/ui/card";
import QRCode from "react-qr-code";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { updateSiteQR } from "@/actions/siteAction";
import { handleApiError } from "@/lib/validation";

interface SiteQRSectionProps {
    siteId: string;
    qrKey: string | null | undefined;
    qrGeneratedAt: string | Date | null | undefined;
    t: (key: string) => string;
    /** Company timezone string e.g. "Asia/Kolkata" — used to display qrGeneratedAt in local time */
    timezone?: string;
    /** Set to true when the logged-in site user is managing their own QR (uses /site/my-qr endpoint) */
    selfService?: boolean;
    /** Whether the current user can generate/regenerate QR (false hides the action button) */
    canManageQR?: boolean;
    /** Optional extra query keys to invalidate after generate/regenerate (e.g. ["adminProfile"]) */
    extraInvalidateKeys?: string[][];
    /** Optional callback after a successful generate/regenerate (e.g. to update local state) */
    onSuccess?: (data: { qrKey: string; qrGeneratedAt: string }) => void;
}

const SiteQRSection = ({
    siteId,
    qrKey,
    qrGeneratedAt,
    t,
    timezone,
    selfService = false,
    canManageQR = true,
    extraInvalidateKeys = [],
    onSuccess,
}: SiteQRSectionProps) => {
    const queryClient = useQueryClient();
    const [isLoading, setIsLoading] = useState(false);
    // Local state so the QR updates immediately after generate/regenerate without needing a page reload
    const [localQrKey, setLocalQrKey] = useState<string | null | undefined>(qrKey);
    const [localQrGeneratedAt, setLocalQrGeneratedAt] = useState<string | Date | null | undefined>(qrGeneratedAt);
    const qrRef = useRef<HTMLDivElement>(null);

    const handleDownloadQR = () => {
        const svgElement = qrRef.current?.querySelector("svg");
        if (!svgElement) {
            toast.error("QR Code element not found");
            return;
        }

        try {
            const svgString = new XMLSerializer().serializeToString(svgElement);
            const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
            const URL = window.URL || window.webkitURL || window;
            const blobURL = URL.createObjectURL(svgBlob);
            
            const image = new Image();
            image.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = 512;
                canvas.height = 512;
                const context = canvas.getContext("2d");
                if (context) {
                    context.fillStyle = "#FFFFFF";
                    context.fillRect(0, 0, canvas.width, canvas.height);
                    context.drawImage(image, 0, 0, 512, 512);
                    const pngURL = canvas.toDataURL("image/png");
                    
                    const downloadLink = document.createElement("a");
                    downloadLink.href = pngURL;
                    downloadLink.download = `site-qr-code-${siteId || "download"}.png`;
                    document.body.appendChild(downloadLink);
                    downloadLink.click();
                    document.body.removeChild(downloadLink);
                }
                URL.revokeObjectURL(blobURL);
            };
            image.src = blobURL;
        } catch (error) {
            console.error("Error downloading QR code:", error);
            toast.error("Failed to download QR code");
        }
    };

    const invalidateAll = (newSiteId: string) => {
        queryClient.invalidateQueries(["get-site-details", newSiteId]);
        extraInvalidateKeys.forEach((key) => queryClient.invalidateQueries(key));
    };

    // Single handler for both generate and regenerate — same API, same logic
    const handleQRAction = async () => {
        setIsLoading(true);
        try {
            // selfService = site user → no siteId sent, backend uses req.user._id
            // admin/supervisor → siteId sent to /site/regenerate-qr
            const response = await updateSiteQR(selfService ? undefined : siteId);

            if (response?.status === 2) {
                handleApiError(response);
            } else {
                const successKey = displayKey ? "site.qr_regenerated_success" : "site.qr_generated_success";
                toast.success(t(successKey) || "QR code updated successfully");
                const newKey = response?.data?.qrKey;
                const newAt = response?.data?.generatedAt;
                if (newKey) {
                    setLocalQrKey(newKey);
                    setLocalQrGeneratedAt(newAt);
                    onSuccess?.({ qrKey: newKey, qrGeneratedAt: newAt });
                }
                invalidateAll(siteId);
            }
        } catch {
            toast.error(t("site.qr_generate_failed") || "Failed to update QR code");
        } finally {
            setIsLoading(false);
        }
    };

    // Use local state (updated immediately) or fall back to props
    const displayKey = localQrKey ?? qrKey;
    const displayAt = localQrGeneratedAt ?? qrGeneratedAt;

    return (
        <>
            {/* Header */}
            <div className="bg-muted/30 border-b border-border px-6 py-4 flex justify-between items-center flex-wrap gap-4">
                <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                    <QrCode className="w-5 h-5" />
                    {t("site.qr_code") || "QR Code"}
                </h2>
                <div className="flex items-center gap-2">
                    {displayKey && (
                        <Button
                            size="sm"
                            variant="outline"
                            type="button"
                            onClick={handleDownloadQR}
                            className="flex items-center gap-2"
                        >
                            <Download className="w-4 h-4" />
                            {t("site.download_qr") || "Download QR Code"}
                        </Button>
                    )}
                    {canManageQR && (
                        displayKey ? (
                            <Button
                                size="sm"
                                variant="outline"
                                type="button"
                                onClick={handleQRAction}
                                disabled={isLoading}
                                className="flex items-center gap-2"
                            >
                                <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
                                {isLoading
                                    ? (t("site.regenerating") || "Regenerating...")
                                    : (t("site.regenerate_qr") || "Regenerate QR")}
                            </Button>
                        ) : (
                            <Button
                                size="sm"
                                type="button"
                                onClick={handleQRAction}
                                disabled={isLoading}
                                className="flex items-center gap-2"
                            >
                                <QrCode className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
                                {isLoading
                                    ? (t("site.generating") || "Generating...")
                                    : (t("site.generate_qr") || "Generate QR Code")}
                            </Button>
                        )
                    )}
                </div>
            </div>

            {/* Body */}
            <div className="p-6">
                {displayKey ? (
                <div className="flex flex-col md:flex-row items-center gap-8">
                    {/* QR Image */}
                    <div ref={qrRef} className="flex-shrink-0 p-6 bg-white rounded-2xl shadow-sm border border-border">
                        <QRCode
                            value={displayKey}
                            size={180}
                            style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                            viewBox="0 0 256 256"
                        />
                    </div>

                    {/* Info */}
                    <div className="flex-1 space-y-4">
                        {displayAt && (
                            <div className="flex items-center gap-3 p-4 rounded-xl border border-border">
                                <Calendar className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                                <div>
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider block mb-0.5">
                                        {t("site.qr_generated_at") || "Generated At"}
                                    </span>
                                    <span className="text-sm font-medium text-foreground">
                                        {formatDateInTimezone(displayAt ?? undefined, timezone, "DD MMM YYYY, hh:mm A")}
                                    </span>
                                </div>
                            </div>
                        )}
                        {canManageQR && (
                        <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 flex gap-3">
                            <span className="text-destructive flex-shrink-0">⚠️</span>
                            <p className="text-sm text-destructive font-medium">
                                {t("site.qr_regenerate_warning") || "Regenerating the QR code will immediately invalidate the current code. Employees will need to scan the new code."}
                            </p>
                        </div>
                        )}
                    </div>
                </div>
            ) : (
                /* No QR yet */
                <div className="flex flex-col items-center justify-center py-10 gap-4 text-center">
                    <div className="p-5 bg-muted/50 rounded-2xl">
                        <QrCode className="w-14 h-14 text-muted-foreground" />
                    </div>
                    <div>
                        <p className="font-semibold text-foreground text-lg">
                            {t("site.no_qr_yet") || "No QR Code Generated"}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                            {canManageQR
                                ? (t("site.no_qr_description") || "This site was created before the QR attendance feature. Click the button above to generate a QR code.")
                                : (t("site.no_qr_permission") || "No QR code has been generated for this site yet.")}
                        </p>
                    </div>
                </div>
            )}
            </div>
        </>
    );
};

export default SiteQRSection;
