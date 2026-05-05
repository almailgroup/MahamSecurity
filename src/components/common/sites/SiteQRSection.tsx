"use client";

import { useState } from "react";
import { useQueryClient } from "react-query";
import { toast } from "react-toastify";
import { QrCode, RefreshCw, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardTitle } from "@/components/ui/card";
import QRCode from "react-qr-code";
import moment from "moment-timezone";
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

    console.log("SiteQRSection render", {timezone, siteId, qrKey, qrGeneratedAt, displayKey, displayAt });

    // Format date in company timezone — falls back to browser local time if no timezone provided
    const formatDate = (date: string | Date | null | undefined) => {
        if (!date) return "";
        const tz = timezone && moment.tz.zone(timezone) ? timezone : moment.tz.guess();
        return moment.utc(date).tz(tz).format("DD MMM YYYY, hh:mm A");
    };

    return (
        <>
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-4 pb-6">
                <CardTitle className="flex items-center gap-3 text-2xl">
                    <div className="p-2 bg-gradient-to-r from-violet-500 to-purple-600 rounded-lg">
                        <QrCode className="w-6 h-6 text-white" />
                    </div>
                    {t("site.site_qr_code") || "Site QR Code"}
                </CardTitle>
                {canManageQR && (displayKey ? (
                    <Button
                        size="sm"
                        variant="outline"
                        type="button"
                        onClick={handleQRAction}
                        disabled={isLoading}
                        className="flex items-center gap-2 border-violet-300 text-violet-700 hover:bg-violet-50 dark:border-violet-600 dark:text-violet-400 dark:hover:bg-violet-900/20"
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
                        className="flex items-center gap-2 bg-violet-600 hover:bg-violet-700 text-white"
                    >
                        <QrCode className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
                        {isLoading
                            ? (t("site.generating") || "Generating...")
                            : (t("site.generate_qr") || "Generate QR Code")}
                    </Button>
                ))}
            </div>

            {/* Body */}
            {displayKey ? (
                <div className="flex flex-col md:flex-row items-center gap-8">
                    {/* QR Image */}
                    <div className="flex-shrink-0 p-6 bg-white rounded-2xl shadow-inner border border-slate-200/50 dark:border-slate-600/50">
                        <QRCode
                            value={displayKey}
                            size={180}
                            style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                            viewBox="0 0 256 256"
                        />
                    </div>

                    {/* Info */}
                    <div className="flex-1 space-y-3">
                        {displayAt && (
                            <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-700/50">
                                <Calendar className="w-4 h-4 text-slate-500 flex-shrink-0" />
                                <div>
                                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide block">
                                        {t("site.qr_generated_at") || "Generated At"}
                                    </span>
                                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                                        {formatDate(displayAt)}
                                    </span>
                                </div>
                            </div>
                        )}
                        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200/50 dark:border-amber-700/50">
                            <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                                ⚠️ {t("site.qr_regenerate_warning") || "Regenerating will immediately invalidate the current code."}
                            </p>
                        </div>
                    </div>
                </div>
            ) : (
                /* No QR yet */
                <div className="flex flex-col items-center justify-center py-10 gap-4 text-center">
                    <div className="p-5 bg-slate-100 dark:bg-slate-700/50 rounded-2xl">
                        <QrCode className="w-14 h-14 text-slate-400" />
                    </div>
                    <div>
                        <p className="font-semibold text-slate-700 dark:text-slate-200 text-lg">
                            {t("site.no_qr_yet") || "No QR Code Generated"}
                        </p>
                        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                            {t("site.no_qr_description") || "This site was created before the QR attendance feature. Click the button above to generate a QR code."}
                        </p>
                    </div>
                </div>
            )}
        </>
    );
};

export default SiteQRSection;
