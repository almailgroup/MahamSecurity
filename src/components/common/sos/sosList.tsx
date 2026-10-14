"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { handleApiError } from "@/lib/validation";
import { Clock, ShieldAlert, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import moment from "moment-timezone";
import NotificationListSkeleton from "../notification/NotificationListSkeleton";
import { sosHistoryList, addSosResponse, exportSosHistory } from "@/actions/sosAction";
import { toast } from "react-toastify";
import { MessageCircle, Send, Siren } from "lucide-react";
import { Input } from "@/components/ui/input";
import SosDetailsModal from "./SosDetailsModal";
import SosSendModal from "@/modals/SosSendModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType, ExportFormat } from "@/actions/clientCommon";
import DatePickerRange from "@/components/ui/DatePicker";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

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
        return user.guardTypeTitle;
    }
    return getRoleString(user?.userType, t);
};

const SosList = ({ t }: { t: (key: string) => string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(50);
    const [totalSos, setTotalSos] = useState<number>(0);
    const [clickNextPage, setClickNextPage] = useState(true);
    const [sosAllData, setSosAllData] = useState<any[]>([]);
    const [replyText, setReplyText] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState<Record<string, boolean>>({});
    const [selectedSosId, setSelectedSosId] = useState<string | null>(null);
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
    const [openSendSosModal, setOpenSendSosModal] = useState(false);
    const queryClient = useQueryClient();

    const canSendSos = adminData?.userType === UserType.SITE_MANAGEMENT;
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const handleSetStartDate = (date: Date | null) => {
        setStartDate(date);
        setCurrentPage(1);
        setClickNextPage(true);
    };

    const handleSetEndDate = (date: Date | null) => {
        setEndDate(date);
        setCurrentPage(1);
        setClickNextPage(true);
    };

    const handleExportExcel = async () => {
        try {
            setIsDownloadingExcel(true);
            const params = {
                startDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                endDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
            };
            const response = await exportSosHistory(params, ExportFormat.EXCEL);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_excel_error") || "Error downloading Excel");
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `sos-history-report-${moment().format("YYYYMMDDHHmmss")}.xlsx`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast.success(t("common.download_success") || "Report downloaded successfully");
        } catch (error) {
            console.error(error);
            toast.error(t("common.download_excel_error") || "Error downloading Excel");
        } finally {
            setIsDownloadingExcel(false);
        }
    };

    const handleExportPdf = async () => {
        try {
            setIsDownloadingPdf(true);
            const params = {
                startDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                endDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
            };
            const response = await exportSosHistory(params, ExportFormat.PDF);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_pdf_error") || "Error downloading PDF");
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/pdf" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `sos-history-report-${moment().format("YYYYMMDDHHmmss")}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast.success(t("common.download_success") || "Report downloaded successfully");
        } catch (error) {
            console.error(error);
            toast.error(t("common.download_pdf_error") || "Error downloading PDF");
        } finally {
            setIsDownloadingPdf(false);
        }
    };

    const { data: sosAlerts, isFetching: isSosLoading } = useQuery(
        ["sos-history-list", currentPage, limit, startDate, endDate],
        async () => {
            const response = await sosHistoryList({
                page: currentPage,
                limit,
                startDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                endDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
            });
            if (response?.status == 2) handleApiError(response);
            setSosAllData((prev) => {
                if (currentPage === 1) return response?.data || [];
                const mergedArray = [...prev, ...(response?.data || [])];
                const uniqueSos = Array.from(
                    new Map(mergedArray.map((item) => [item._id.toString(), item])).values()
                );
                return uniqueSos;
            });
            setTotalSos(response?.meta?.total || 0);
            setClickNextPage(false);
            return response?.data || [];
        },
        { enabled: true, refetchOnWindowFocus: false }
    );

    const groupedSos = useMemo(() => {
        const groups: Record<string, any[]> = {};
        const tz = companyTimezone && moment.tz.zone(companyTimezone) ? companyTimezone : moment.tz.guess();
        sosAllData?.forEach((sosAlert: any) => {
            const created = moment(sosAlert.createdAt).tz(tz);
            const groupKey = created.calendar(moment.tz(tz), {
                sameDay: `[${t("sos.group.today")}]`,
                nextDay: `[${t("sos.group.tomorrow")}]`,
                lastDay: `[${t("sos.group.yesterday")}]`,
                lastWeek: `[${t("sos.group.last_week")}]`,
                sameElse: "MMMM D, YYYY",
            });
            if (!groups[groupKey]) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(sosAlert);
        });
        return groups;
    }, [sosAllData, t, companyTimezone]);

    const handleNext = () => {
        setClickNextPage(true);
        setCurrentPage(currentPage + 1);
    };

    const handleReplyChange = (sosId: string, text: string) => {
        setReplyText(prev => ({ ...prev, [sosId]: text }));
    };

    const handleReplySubmit = async (sosId: string) => {
        const text = replyText[sosId]?.trim();
        if (!text) return;

        setIsSubmitting(prev => ({ ...prev, [sosId]: true }));
        try {
            const response = await addSosResponse({ sosId, message: text });
            if (response.status === 2) {
                handleApiError(response);
            } else {
                toast.success(t("sos.response_added"));
                setReplyText(prev => ({ ...prev, [sosId]: "" }));
                queryClient.invalidateQueries("sos-history-list");

                // Optimistically update
                setSosAllData(prev => prev.map(s => {
                    if (s._id === sosId) {
                        return {
                            ...s,
                            responses: [...(s.responses || []), {
                                message: text,
                                createdAt: new Date(),
                                user: { name: t("sos.you") } // Simple optimistic placeholder
                            }]
                        };
                    }
                    return s;
                }));
            }
        } catch (error) {
            console.error(error);
            toast.error(t("sos.failed_to_add_response"));
        } finally {
            setIsSubmitting(prev => ({ ...prev, [sosId]: false }));
        }
    };

    return (
        <>
            <Card className="min-h-[calc(100vh-140px)]">
                <div className="flex flex-wrap items-center justify-between gap-4 p-4 border-b border-secondary/10 dark:border-white/10">
                    <div className="flex items-center gap-2">
                        <ShieldAlert className="w-6 h-6 text-red-500" />
                        <h2 className="text-lg font-bold text-secondary dark:text-white">{t("sos.sos_list")}</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        {canSendSos && (
                            <Button
                                variant="danger"
                                size="sm"
                                onClick={() => setOpenSendSosModal(true)}
                                className="h-10 px-4"
                            >
                                <Siren className="mr-2 h-4 w-4" />
                                {t("sos.send_sos")}
                            </Button>
                        )}
                        <div className="w-[220px]">
                            <DatePickerRange
                                noMaxDate={false}
                                startDate={startDate}
                                endDate={endDate}
                                setStartDate={handleSetStartDate}
                                setEndDate={handleSetEndDate}
                                timezone={companyTimezone}
                            />
                        </div>
                        {sosAllData.length > 0 && (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleExportExcel}
                                    disabled={isDownloadingExcel}
                                    className="h-10 px-4"
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    {isDownloadingExcel ? t("common.downloading") || "Downloading..." : t("common.export_excel") || "Export Excel"}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleExportPdf}
                                    disabled={isDownloadingPdf}
                                    className="h-10 px-4"
                                >
                                    <Download className="mr-2 h-4 w-4" />
                                    {isDownloadingPdf ? t("common.downloading") || "Downloading..." : t("common.export_pdf") || "Export PDF"}
                                </Button>
                            </>
                        )}
                    </div>
                </div>
                {sosAllData.length === 0 && !isSosLoading ? (
                    <div className="h-[calc(80vh-100px)] flex items-center justify-center p-4">
                        <div className="flex items-center justify-center flex-col gap-4">
                            <ShieldAlert className="w-12 h-12 text-red-500 mb-4" />
                            <h3 className="text-xl font-semibold">{t("sos.no_sos_found")}</h3>
                        </div>
                    </div>
                ) : (
                    <CardContent className="grid grid-cols-1 gap-x-6 gap-y-4 pt-4">
                        {Object.entries(groupedSos).map(([groupLabel, alerts]) => (
                            <div key={groupLabel} className="space-y-2">
                                <p className="text-sm font-semibold text-primary dark:text-white">{groupLabel}</p>
                                <div className="grid md:grid-cols-2 gap-x-6 gap-y-3">
                                    {alerts.map((sos: any, index: number) => (
                                        <Card
                                            key={index}
                                            className="bg-red-500/10 border-red-500/20 dark:border-red-500/20 p-3 cursor-pointer hover:bg-red-500/20 transition-colors"
                                            onClick={() => setSelectedSosId(sos._id)}
                                        >
                                            <CardContent className="p-0 xl:p-0">
                                                <div className="flex items-start justify-between gap-4 w-full">
                                                    <div className="flex items-start gap-4 w-full">
                                                        <Avatar className="w-10 h-10 border border-red-500 shrink-0">
                                                            <AvatarImage
                                                                src={`${process.env.NEXT_PUBLIC_IMAGE_API_BASE_URL}/${sos?.sender?.profileImage}`}
                                                                alt={`${sos?.sender?.name}`}
                                                            />
                                                            <AvatarFallback className="bg-red-500/20 text-red-700 font-semibold">
                                                                {sos?.sender?.name?.charAt(0).toUpperCase()}
                                                                {sos?.sender?.name?.charAt(1).toUpperCase()}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                                            <p className="font-semibold text-lg flex items-center gap-2 text-red-600 truncate">
                                                                {adminData?._id === sos?.sender?._id ? (
                                                                    `${sos?.sender?.name} (${t("sos.you")})`
                                                                ) : (
                                                                    `${sos?.sender?.name} ${sos?.sender?.userType ? `(${getUserDisplayRole(sos.sender, t)})` : ""}`
                                                                )}
                                                            </p>
                                                            <p className="line-clamp-2 text-secondary/90 dark:text-white/90 break-words">
                                                                {sos?.message || t("sos.emergency_sos_triggered")}
                                                            </p>
                                                            {Number(sos?.sender?.userType) === UserType.GUARD && (
                                                                <div className="text-xs text-secondary/80 dark:text-white/70 space-y-0.5 mt-0.5">
                                                                    {sos?.siteManagement?.name && (
                                                                        <p>
                                                                            <span className="font-semibold">{t("sos.site_management") || "Site Management"}:</span>{" "}
                                                                            {sos.siteManagement.name}
                                                                        </p>
                                                                    )}
                                                                    {(sos?.siteSupervisors?.length > 0 || sos?.siteSupervisor?.name) && (
                                                                        <p>
                                                                            <span className="font-semibold">{t("sos.site_supervisor") || "Site Supervisor"}:</span>{" "}
                                                                            {sos?.siteSupervisors?.length > 0
                                                                                ? sos.siteSupervisors.map((s: any) => s.name).filter(Boolean).join(", ")
                                                                                : sos.siteSupervisor.name}
                                                                        </p>
                                                                    )}
                                                                    {sos?.company?.name && (
                                                                        <p>
                                                                            <span className="font-semibold">{t("sos.company") || "Company"}:</span>{" "}
                                                                            {sos.company.name}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            )}
                                                            {sos?.address?.fullAddress && (
                                                                <p className="text-sm font-medium mt-1 break-words">
                                                                    <span className="font-semibold">{t("sos.address")}:</span> {sos.address.fullAddress}
                                                                </p>
                                                            )}
                                                            {sos?.location?.coordinates && sos.location.coordinates.length === 2 && (
                                                                <p className="text-xs font-medium text-red-500/80">
                                                                    {t("sos.location_coordinates")}: [{sos.location.coordinates[0]}, {sos.location.coordinates[1]}]
                                                                </p>
                                                            )}
                                                            <p className="text-sm flex items-center gap-2 mt-1 text-secondary/80 dark:text-white/90">
                                                                <Clock size={16} className="text-secondary/60 dark:text-white/80" />
                                                                {formatDateInTimezone(sos?.createdAt, companyTimezone, "hh:mm A")}{" "}
                                                                <span className="text-secondary/50 dark:text-white/60">
                                                                    {formatDateInTimezone(sos?.createdAt, companyTimezone, "MMMM D, YYYY")}
                                                                </span>
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </CardContent>
                )}
                {isSosLoading && clickNextPage ? (
                    <div className="p-4 space-y-3">
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                        <NotificationListSkeleton />
                    </div>
                ) : (
                    sosAllData?.length > 0 &&
                    sosAllData?.length < totalSos && (
                        <div className="flex items-center justify-end space-x-2 py-4">
                            <Button size="sm" variant="link" className="flex mx-auto mt-1 mb-2 text-xs" onClick={handleNext}>
                                {t("sos.view_more")}
                            </Button>
                        </div>
                    )
                )}
            </Card>

            <SosDetailsModal
                sosId={selectedSosId}
                isOpen={!!selectedSosId}
                onClose={() => setSelectedSosId(null)}
            />

            {canSendSos && (
                <SosSendModal
                    open={openSendSosModal}
                    close={() => setOpenSendSosModal(false)}
                    t={t}
                />
            )}
        </>
    );
};

export default SosList;
