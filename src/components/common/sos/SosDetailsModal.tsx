"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useQuery, useQueryClient } from "react-query";
import { getSosDetails, addSosResponse } from "@/actions/sosAction";
import { handleApiError } from "@/lib/validation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MapPin, Clock, ChevronLeft, Map as MapIcon, Send, X } from "lucide-react";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { UserType } from "@/actions/clientCommon";
import { useTranslation } from "@/i18n/client";
import { useParams } from "next/navigation";
import { useState, useRef, useEffect, useMemo } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { toast } from "react-toastify";
import { useAuthStore } from "@/hooks/useAuthStore";

const getRoleString = (type: number, t: (key: string) => string) => {
    switch (type) {
        case UserType.ADMIN: return t("roles.admin");
        case UserType.SUB_ADMIN: return t("roles.sub_admin");
        case UserType.COMPANY: return t("roles.company");
        case UserType.COMPANY_ROLE: return t("roles.supervisor");
        case UserType.GUARD: return t("roles.guard") || t("guard_module.guard") || "Employee";
        case UserType.SITE_MANAGEMENT:
            return t("roles.site_management") || t("site.site_management") || "Site Management";
        case UserType.SITE_SUPERVISOR:
            return t("roles.site_supervisor") || t("site.site_supervisor") || "Site Supervisor";
        default: return "";
    }
};

const getUserDisplayRole = (user: any, t: (key: string) => string) => {
    if (user?.roleName) {
        return user.roleName;
    }
    if (user?.userType === UserType.GUARD && user?.guardTypeTitle) {
        return `${getRoleString(user?.userType, t)} / ${user.guardTypeTitle}`;
    }
    return getRoleString(user?.userType, t);
};

interface SosDetailsModalProps {
    sosId: string | null;
    isOpen: boolean;
    onClose: () => void;
}

export default function SosDetailsModal({ sosId, isOpen, onClose }: SosDetailsModalProps) {
    const params = useParams() as { lng: string; webUser: string };
    const { lng } = params;
    const { t } = useTranslation(lng, "validations");
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const [isReplying, setIsReplying] = useState(false);
    const [replyText, setReplyText] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const replyInputRef = useRef<HTMLTextAreaElement>(null);

    const { data: sos, isLoading } = useQuery(
        ["sos-details", sosId],
        async () => {
            if (!sosId) return null;
            const response = await getSosDetails(sosId);
            if (response?.status == 2) {
                handleApiError(response);
                return null;
            }
            return response?.data || null;
        },
        { enabled: !!sosId && isOpen, refetchOnWindowFocus: false }
    );

    useEffect(() => {
        if (!isOpen) {
            setIsReplying(false);
            setReplyText("");
        }
    }, [isOpen]);

    const isSosCreator = useMemo(() => {
        const currentUserId = adminData?._id || adminData?.id;
        if (!sos || !currentUserId) return false;
        const creatorId = sos.sender?._id || sos.userId?._id || sos.userId;
        return String(creatorId) === String(currentUserId);
    }, [sos, adminData?._id, adminData?.id]);

    useEffect(() => {
        if (isSosCreator) {
            setIsReplying(false);
            setReplyText("");
        }
    }, [isSosCreator]);

    const handleReplySubmit = async () => {
        const text = replyText.trim();
        if (!text || !sosId || isSosCreator) return;

        setIsSubmitting(true);
        try {
            const response = await addSosResponse({ sosId, message: text });
            if (response.status === 2) {
                handleApiError(response);
            } else {
                toast.success(t("sos.response_added") || "Response added successfully");
                setReplyText("");
                setIsReplying(false);
                queryClient.invalidateQueries(["sos-details", sosId]);
                queryClient.invalidateQueries("sos-history-list");
            }
        } catch (error) {
            console.error(error);
            toast.error("Failed to add response");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isOpen) return null;

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-4 bg-white dark:bg-background border-b shrink-0">
                    <button onClick={onClose} className="p-1 -ml-1 text-gray-600 dark:text-gray-300 hover:text-primary transition-colors">
                        <ChevronLeft size={24} />
                    </button>
                    <span className="font-bold text-lg">{t("sos.alert_details")}</span>
                    {isSosCreator ? (
                        <span className="w-12" />
                    ) : (
                        <button
                            onClick={() => {
                                setIsReplying(true);
                                setTimeout(() => replyInputRef.current?.focus(), 100);
                            }}
                            className="text-primary dark:text-white font-semibold p-1 hover:opacity-80 transition-opacity"
                        >
                            {t("sos.reply")}
                        </button>
                    )}
                </div>

                <div className="overflow-y-auto flex-1 p-4 custom-scrollbar pb-4">
                    {isLoading || !sos ? (
                        <div className="flex justify-center py-20">
                            <span className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></span>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Alert Main Details */}
                            <div className="bg-white dark:bg-background rounded-xl p-4 shadow-sm border border-border space-y-3">
                                <h3 className="font-bold text-lg text-gray-900 dark:text-white">
                                    {sos.message || t("sos.emergency_alert")}
                                </h3>

                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 text-primary dark:text-white/90 font-medium">
                                        <Clock size={18} className="shrink-0" />
                                        <span>{formatDateInTimezone(sos.createdAt, companyTimezone, "MMMM DD, YYYY • hh:mm A")}</span>
                                    </div>

                                    {sos.address?.fullAddress && (
                                        <div className="flex items-start gap-2 text-gray-600 dark:text-gray-300">
                                            <MapPin size={18} className="shrink-0 mt-0.5 text-primary dark:text-white/90" />
                                            <span className="text-[15px] leading-relaxed">{sos.address.fullAddress}</span>
                                        </div>
                                    )}
                                </div>

                                {sos.location?.coordinates && sos.location.coordinates.length === 2 && (() => {
                                    // GeoJSON Point is [longitude, latitude]
                                    const [longitude, latitude] = sos.location.coordinates;
                                    const mapsQuery = `${latitude},${longitude}`;
                                    return (
                                    <div className="mt-4 overflow-hidden rounded-xl border border-border">
                                        <iframe
                                            width="100%"
                                            height="180"
                                            style={{ border: 0 }}
                                            loading="lazy"
                                            allowFullScreen
                                            referrerPolicy="no-referrer-when-downgrade"
                                            src={`https://maps.google.com/maps?q=${mapsQuery}&z=15&output=embed`}
                                        ></iframe>
                                        <div className="bg-white dark:bg-background p-3 flex items-center gap-2 cursor-pointer border-t">
                                            <MapIcon size={18} className="text-primary" />
                                            <a
                                                href={`https://www.google.com/maps?q=${mapsQuery}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="text-primary font-semibold text-sm hover:underline"
                                            >
                                                {t("sos.open_in_google_maps")}
                                            </a>
                                        </div>
                                    </div>
                                    );
                                })()}
                            </div>

                            {/* Alert Initiator */}
                            <div className="space-y-2">
                                <h4 className="font-bold text-gray-500 dark:text-gray-400 text-sm tracking-wider uppercase ml-1">
                                    {t("sos.alert_initiator")}
                                </h4>
                                <div className="bg-white dark:bg-background rounded-xl p-4 shadow-sm border border-border flex items-center gap-4">
                                    <Avatar className="w-14 h-14 border border-border rounded-xl">
                                        <AvatarImage
                                            src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${sos.sender?.profileImage}`}
                                            alt={`${sos.sender?.name}`}
                                            className="object-cover"
                                        />
                                        <AvatarFallback className="bg-gray-100 text-gray-700 font-bold text-lg rounded-xl">
                                            {sos.sender?.name?.substring(0, 2).toUpperCase()}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex min-w-0 flex-col flex-1">
                                        <TableTruncatedCell
                                            value={sos.sender?.name}
                                            className="font-bold text-base text-gray-900 dark:text-white"
                                        />
                                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                                            ({getUserDisplayRole(sos.sender, t)})
                                        </p>
                                    </div>
                                </div>
                                {Number(sos.sender?.userType) === UserType.GUARD && (
                                    <div className="bg-white dark:bg-background rounded-xl p-4 shadow-sm border border-border space-y-2 text-sm">
                                        {sos.siteManagement?.name && (
                                            <p>
                                                <span className="font-semibold text-secondary/80 dark:text-white/70">
                                                    {t("sos.site_management") || "Site Management"}:
                                                </span>{" "}
                                                <span className="text-gray-900 dark:text-white">{sos.siteManagement.name}</span>
                                            </p>
                                        )}
                                        {(sos.siteSupervisors?.length > 0 || sos.siteSupervisor?.name) && (
                                            <p>
                                                <span className="font-semibold text-secondary/80 dark:text-white/70">
                                                    {t("sos.site_supervisor") || "Site Supervisor"}:
                                                </span>{" "}
                                                <span className="text-gray-900 dark:text-white">
                                                    {sos.siteSupervisors?.length > 0
                                                        ? sos.siteSupervisors.map((s: any) => s.name).filter(Boolean).join(", ")
                                                        : sos.siteSupervisor.name}
                                                </span>
                                            </p>
                                        )}
                                        {sos.company?.name && (
                                            <p>
                                                <span className="font-semibold text-secondary/80 dark:text-white/70">
                                                    {t("sos.company") || "Company"}:
                                                </span>{" "}
                                                <span className="text-gray-900 dark:text-white">{sos.company.name}</span>
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Responses */}
                            <div className="space-y-2">
                                <h4 className="font-bold text-gray-500 dark:text-gray-400 text-sm tracking-wider uppercase ml-1">
                                    {t("sos.responses")} ({sos.responses?.length || 0})
                                </h4>
                                {sos.responses && sos.responses.length > 0 ? (
                                    <div className="space-y-3">
                                        {[...sos.responses].sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((reply: any, rIdx: number) => (
                                            <div key={rIdx} className="bg-white dark:bg-background rounded-xl p-4 shadow-sm border border-border flex items-start gap-3">
                                                <Avatar className="w-10 h-10 shrink-0">
                                                    <AvatarImage
                                                        src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${reply.user?.profileImage}`}
                                                        alt={`${reply.user?.name}`}
                                                    />
                                                    <AvatarFallback className="text-sm font-bold bg-[#0081F1] text-white">
                                                        {reply.user?.name?.substring(0, 2).toUpperCase()}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex min-w-0 flex-col gap-0.5">
                                                        <TableTruncatedCell
                                                            value={reply.user?.name}
                                                            className="text-[15px] font-bold text-gray-900 dark:text-white"
                                                        />
                                                        <p className="text-xs text-gray-400 font-medium truncate">
                                                            {formatDateInTimezone(reply.createdAt, companyTimezone, "MMM DD, YYYY • hh:mm A")}
                                                        </p>
                                                    </div>
                                                    <p className="text-[15px] mt-2 text-gray-800 dark:text-gray-200 break-words">
                                                        {reply.message}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="bg-white dark:bg-background rounded-xl p-6 shadow-sm border border-border text-center text-gray-500">
                                        {t("sos.no_responses_yet")}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Reply Input Sticky Footer */}
                {isReplying && !isLoading && sos && !isSosCreator && (
                    <div className="bg-white dark:bg-background border-t p-4 shrink-0 animate-in slide-in-from-bottom-2 shadow-[0_-4px_10px_-4px_rgba(0,0,0,0.1)]">
                        <div className="flex items-stretch gap-2">
                            <Textarea
                                ref={replyInputRef}
                                placeholder={t("sos.type_response")}
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                className="flex-1 bg-transparent min-h-[72px] max-h-[150px] resize-y"
                                maxLength={255}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        if (replyText.trim().length >= 2) handleReplySubmit();
                                    }
                                }}
                            />
                            <div className="flex flex-col justify-end gap-2 shrink-0">
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    className="h-8 w-8 rounded-lg bg-gray-100 dark:bg-gray-800/60 text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                                    onClick={() => setIsReplying(false)}
                                >
                                    <X size={16} />
                                </Button>
                                <Button
                                    size="icon-sm"
                                    onClick={handleReplySubmit}
                                    disabled={!replyText.trim() || replyText.trim().length < 2 || isSubmitting}
                                    className="h-8 w-8 rounded-lg bg-primary hover:bg-primary/90"
                                >
                                    {isSubmitting ? (
                                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                                    ) : (
                                        <Send size={14} />
                                    )}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
