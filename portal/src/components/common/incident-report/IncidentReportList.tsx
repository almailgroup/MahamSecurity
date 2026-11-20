"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, MessageSquareText, Plus, Edit, Trash2, User, CalendarDays, FileText, CheckCircle2, AlignLeft, Building2, MessageCircle, Paperclip, Download, UserPlus, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { DataTable } from "../tables/DataTable";
import { DATA_TABLE_TRUNCATABLE_CLASS } from "@/components/common/tables/TableTruncatedCell";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { useParams } from "next/navigation";
import Loading from "../loader";
import { GuardSearchSelect } from "@/components/common/guard/GuardSearchSelect";
import DatePickerRange from "@/components/ui/DatePicker";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { listIncidentReportsApi, deleteIncidentReportApi, exportIncidentReportsApi } from "@/actions/incidentReportAction";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import { IncidentReportType, IncidentReportStatus } from "@/actions/incidentReportTypes";
import { getGuardList, getProfile } from "@/actions/authAction";
import { getOneSite, sitesList } from "@/actions/siteAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";
import { UserType, ExportFormat } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { handleApiError } from "@/lib/validation";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import moment from "moment";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { IncidentReportFormModal } from "./IncidentReportForm";
import IncidentReportResponse from "./IncidentReportResponse";
import AssignIncidentReportModal from "@/modals/AssignIncidentReportModal";
import IncidentReportAssignHistoryModal from "@/modals/IncidentReportAssignHistoryModal";
import { Badge } from "@/components/ui/badge";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import {
    canDeleteSiteIncidentReport,
    canEditSiteIncidentReport,
    canManageIncidentReportResponse,
    getIncidentReportActionLabel,
    getIncidentReportStatusInfo,
    hasIncidentReportResponse,
    hasCompanyTakenActionOnIncidentReport,
    isSiteResponseClosed,
    isCompanyResponseClosed,
    matchesIncidentReportType,
    canViewIncidentReportList,
    canAddEditIncidentReportResponse,
    resolveIncidentReportCreatedByType,
} from "./incidentReportStatus";
import { resolveSiteCompanyId, resolveSiteCompanyName } from "./incidentReportAddress";
import { resolveIncidentReportMutationErrorMessage } from "./incidentReportMutationErrors";
import { getLocalizedText } from "@/utils/multiLangUtils";
import {
    IncidentReportDetailRow,
    IncidentReportViewAttachments,
} from "./incidentReportDocuments";
import {
    buildIncidentReportListRequestParams,
    isSiteResponseOwner,
    resolveIncidentReportListContext,
    resolveIncidentReportResponse,
} from "@/lib/incidentReportResponseModel";

interface IncidentReportListProps {
    t: (key: string) => string;
    lng: string;
    reportType?: IncidentReportType;
    /** Exact createdByType filter (6 / 8 / 5) — company site-management / site-supervisor / employee lists */
    creatorUserType?: number;
}

const latestResponseAction = (
    report: IncidentReportPayload,
    owner: "site" | "company"
): string | undefined => {
    const action = resolveIncidentReportResponse(report, owner)?.action;
    if (action === undefined || action === null || action === "") return undefined;
    return String(action);
};

const resolveSiteIncidentStatus = (report: IncidentReportPayload): string => {
    return latestResponseAction(report, "site") || report.siteStatus || IncidentReportStatus.PENDING;
};

/** Company status comes only from companyResponse / status. */
const resolveCompanyIncidentStatus = (report: IncidentReportPayload): string => {
    const companyAction = latestResponseAction(report, "company");
    if (companyAction) return companyAction;
    return report.status || IncidentReportStatus.PENDING;
};

const IncidentReportViewDetails = ({
    report,
    t,
    companyTimezone,
    showSiteName = true,
    reportType,
    lng,
    webUser,
    companyId,
}: {
    report: IncidentReportPayload;
    t: (key: string) => string;
    companyTimezone: string;
    showSiteName?: boolean;
    reportType?: IncidentReportType;
    lng: string;
    webUser: string;
    companyId?: string;
}) => {
    const title = report.title || report.subject || "-";
    const [showFullDescription, setShowFullDescription] = useState(false);
    const employeeName = report.guard?.name || (typeof report.guardId === "object" ? report.guardId?.name : undefined) || report.user?.name || "-";
    const employeeId =
        resolveEntityId(report.guardId) || resolveEntityId(report.guard) || resolveEntityId(report.user);
    const isSiteSupervisorReport = Number(report.createdByType) === UserType.SITE_SUPERVISOR;
    const siteSupervisorName =
        (typeof report.siteSupervisorId === "object" ? report.siteSupervisorId?.name : undefined) ||
        undefined;
    const siteSupervisorEntityId = resolveEntityId(report.siteSupervisorId);
    const siteName =
        report.site?.name ||
        report.siteId?.name ||
        (typeof report.siteManagementId === "object" ? report.siteManagementId?.name : undefined);
    const siteEntityId =
        resolveEntityId(report.siteId) ||
        resolveEntityId(report.site) ||
        resolveEntityId(report.siteManagementId);
    const siteActorName = isSiteSupervisorReport ? siteSupervisorName || siteName : siteName;
    const siteActorEntityId = isSiteSupervisorReport
        ? siteSupervisorEntityId || siteEntityId
        : siteEntityId;
    const siteActorKind = isSiteSupervisorReport ? "siteSupervisor" : "site";

    const renderResponseSections = (
        responses: IncidentReportResponse[] | IncidentReportResponse | undefined,
        label?: string
    ) => {


        if (!responses) return null;
        // Latest record pehla show karo (reverse order)
        const responseList = Array.isArray(responses)
            ? [...responses].reverse()
            : [responses];

        const validResponses = responseList.filter(
            (item) =>
                item?.response?.trim() ||
                (Array.isArray(item?.document) && item.document.length > 0)
        );

        // Jo koi valid response na hoy to section j na batavo
        if (validResponses.length === 0) return null;

        if (responseList.length === 0) return null;

        return (
            <div className="bg-white dark:bg-card border border-border rounded-xl p-4">
                {label && (
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-4">
                        {label}
                    </p>
                )}

                <div className="space-y-4">
                    {responseList.map((item, index) => {
                        const actionLabel =
                            item?.action === undefined ||
                                item?.action === null ||
                                item?.action === ""
                                ? t("incident_report.status_pending")
                                : getIncidentReportActionLabel(item.action, t);

                        const isClosedAction =
                            String(item?.action).toLowerCase() === "close" ||
                            String(item?.action).toLowerCase() === "closed";

                        const hasResponse =
                            item?.response?.trim() ||
                            (Array.isArray(item?.document) &&
                                item.document.length > 0);

                        if (!hasResponse) return null;

                        const actionColor =
                            String(item?.action).toLowerCase() === "close" ||
                                String(item?.action).toLowerCase() === "closed"
                                ? "bg-green-500"
                                : String(item?.action).toLowerCase() === "underinvestigation"
                                    ? "bg-blue-500"
                                    : "bg-orange-400";

                        return (
                            <div
                                key={(item as any)?._id || index}
                                className="border border-border rounded-lg p-4 space-y-4"
                            >
                                {/* Action */}
                                <div className="flex items-start gap-2">
                                    <span
                                        className={`mt-0.5 flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${actionColor}`}
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                                    </span>

                                    <div>
                                        <p className="text-xs text-muted-foreground">
                                            {t("incident_report.action")}
                                        </p>

                                        <p className="text-sm font-semibold">
                                            {actionLabel}
                                        </p>
                                    </div>
                                </div>

                                {/* Response */}
                                <div className="flex items-start gap-2">
                                    <span className="mt-0.5 flex-shrink-0 w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                        <MessageCircle className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                    </span>

                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs text-muted-foreground">
                                            {t("incident_report.response")}
                                        </p>

                                        <p className="text-sm font-semibold break-all whitespace-pre-wrap">
                                            {item.response || "-"}
                                        </p>
                                    </div>
                                </div>

                                {/* Documents */}
                                {Array.isArray(item.document) &&
                                    item.document.length > 0 && (
                                        <div>
                                            <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                                                <Paperclip className="w-3.5 h-3.5" />
                                                {t(
                                                    "incident_report.documents_attachments"
                                                )}{" "}
                                                ({item.document.length})
                                            </p>

                                            <IncidentReportViewAttachments
                                                documents={item.document}
                                                t={t}
                                                inline
                                            />
                                        </div>
                                    )}

                                {/* Date */}
                                {(item as any)?.createdAt && (
                                    <div className="text-xs text-muted-foreground border-t pt-2">
                                        {formatDateInTimezone(
                                            (item as any).createdAt,
                                            companyTimezone,
                                            "DD MMM YYYY, hh:mm A"
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-4">
            {/* Info Card */}
            <div className="bg-white dark:bg-card border border-border rounded-xl p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                    {employeeName !== "-" && (
                        <div className="flex items-start gap-3  sm:col-span-2">
                            <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs text-muted-foreground">{t("notes.employee_name")}</p>
                                <EntityDetailLink
                                    kind="guard"
                                    name={employeeName === "-" ? undefined : employeeName}
                                    entityId={employeeId}
                                    lng={lng}
                                    webUser={webUser}
                                    companyId={companyId}
                                    className="text-sm font-semibold"
                                />
                            </div>
                        </div>
                    )}
                    <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <CalendarDays className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div>
                            <p className="text-xs text-muted-foreground">{t("ticket.created_at")}</p>
                            <p className="text-sm font-semibold">
                                {report.createdAt
                                    ? formatDateInTimezone(report.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                                    : "-"}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <CalendarDays className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div>
                            <p className="text-xs text-muted-foreground">{t("incident_report.date_time")}</p>
                            <p className="text-sm font-semibold">
                                {report.incidentDate
                                    ? formatDateInTimezone(report.incidentDate, companyTimezone, "DD MMM YYYY, hh:mm A")
                                    : "-"}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3 ">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <CheckCircle2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div>
                            <p className="text-xs text-muted-foreground">{t("general_module.status")}</p>
                            <IncidentStatusBadge
                                status={resolveCompanyIncidentStatus(report)}
                                t={t}
                            />
                        </div>
                    </div>
                    <div className="flex items-start gap-3 sm:col-span-2">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <UserPlus className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div className="min-w-0">
                            <p className="text-xs text-muted-foreground">{t("ticket.assigned_to")}</p>
                            <p className="text-sm font-semibold break-words">
                                {getIncidentAssignedToLabel(report, t("site.site_management") || "Site Management")}
                            </p>
                        </div>
                    </div>


                    <div className="flex items-start gap-3 sm:col-span-2">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div>
                            <p className="text-xs text-muted-foreground">{t("incident_report.title")}</p>
                            <p className="text-sm font-semibold truncate max-w-full">
                                {title}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 sm:col-span-2">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>
                        <div>
                            <p className="text-xs text-muted-foreground">{t("incident_report.incident_type")}</p>
                            <p className="text-sm font-semibold truncate max-w-full">
                                {typeof report.incidentTypeId === "object" && report.incidentTypeId
                                    ? getLocalizedText(report.incidentTypeId.title, lng)
                                    : "-"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3 sm:col-span-2">
                        <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            <AlignLeft className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        </span>

                        <div className="flex-1 min-w-0">
                            <p className="text-xs text-muted-foreground">
                                {t("incident_report.description")}
                            </p>

                            <p
                                className={`w-full text-sm font-semibold break-words whitespace-pre-wrap ${report.description && report.description.length > 120 && !showFullDescription ? "line-clamp-2" : ""
                                    }`}
                            >
                                {report.description || "-"}
                            </p>

                            {report.description &&
                                report.description.length > 120 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowFullDescription(!showFullDescription)
                                        }
                                        className="mt-1 text-sm text-blue-600 dark:text-blue-400 font-medium hover:text-blue-700 dark:hover:text-blue-300 hover:underline"
                                    >
                                        {showFullDescription
                                            ? t("general_module.show_less") || "Show Less"
                                            : t("general_module.show_more") || "Show More"}
                                    </button>
                                )}
                        </div>
                    </div>

                    {showSiteName && (
                        <div className="flex items-start gap-3 sm:col-span-2">
                            <span className="mt-0.5 flex-shrink-0 w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                <Building2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="text-xs text-muted-foreground">
                                    {isSiteSupervisorReport
                                        ? t("site.site_supervisor") || t("site_supervisor") || "Site Supervisor"
                                        : t("site.site_management") || t("site_management") || "Site Management"}
                                </p>
                                <EntityDetailLink
                                    kind={siteActorKind}
                                    name={siteActorName}
                                    entityId={siteActorEntityId}
                                    lng={lng}
                                    webUser={webUser}
                                    companyId={companyId}
                                    className="text-sm font-semibold"
                                />
                            </div>
                        </div>
                    )}
                </div>

                {/* Report Documents */}
                {Array.isArray(report.document) && report.document.length > 0 && (
                    <div className="mt-4 pt-4 border-t border-border/50">
                        <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                            <Paperclip className="w-3.5 h-3.5" />
                            {t("incident_report.documents_attachments")} ({report.document.length})
                        </p>
                        <IncidentReportViewAttachments documents={report.document} t={t} inline />
                    </div>
                )}
            </div>
            {renderResponseSections(report.siteResponse, t("incident_report.site_response"))}
            {renderResponseSections(report.companyResponse, t("incident_report.company_response"))}

        </div>
    );
};

const IncidentReportViewModal = ({
    open,
    close,
    report,
    t,
    companyTimezone,
    showSiteName = true,
    reportType,
    lng,
    webUser,
    companyId,
}: {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    t: (key: string) => string;
    companyTimezone: string;
    showSiteName?: boolean;
    reportType?: IncidentReportType;
    lng: string;
    webUser: string;
    companyId?: string;
}) => {
    if (!open || !report) return null;

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{t("incident_report.report_details")}</DialogTitle>
                </DialogHeader>

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    <IncidentReportViewDetails
                        report={report}
                        t={t}
                        companyTimezone={companyTimezone}
                        showSiteName={showSiteName}
                        reportType={reportType}
                        lng={lng}
                        webUser={webUser}
                        companyId={companyId}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
};

const handleIncidentReportListApiError = (response: any, t: (key: string) => string) => {
    if (response?.errorCode === 406) {
        toast.error(t("incident_report.load_failed"));
        return;
    }

    handleApiError(response);
};

const isIncidentAlreadyAssigned = (report: IncidentReportPayload) => {
    if (Array.isArray(report.assignedTo) && report.assignedTo.length > 0) return true;
    if (Array.isArray(report.assignedToUsers) && report.assignedToUsers.length > 0) return true;
    return Boolean(report.assignedToRoleId);
};

const isAssignedToSiteManagementType = (report: IncidentReportPayload) =>
    Number(report.assignType) === UserType.SITE_MANAGEMENT;

const IncidentStatusBadge = ({
    status,
    t,
}: {
    status: IncidentReportStatus | string | number | undefined;
    t: (key: string) => string;
}) => {
    const statusInfo = getIncidentReportStatusInfo(status, t);
    return (
        <Badge variant={statusInfo.variants as any} className="whitespace-nowrap">
            {statusInfo.label}
        </Badge>
    );
};

const getIncidentAssignedToLabel = (
    report: IncidentReportPayload,
    siteManagementLabel = "Site Management"
) => {
    const roleName = report.assignedToRoleData?.roleName?.trim();
    const userNames = (report.assignedToUsers ?? [])
        .map((user) => user?.name?.trim())
        .filter(Boolean)
        .join(", ");
    if (Number(report.assignType) === UserType.SITE_MANAGEMENT) {
        if (userNames) return `${siteManagementLabel} - ${userNames}`;
        return siteManagementLabel;
    }
    if (roleName && userNames) return `${roleName} - ${userNames}`;
    if (roleName) return roleName;
    if (userNames) return userNames;
    return "-";
};

const isIncidentAssignedToCurrentUser = (
    report: IncidentReportPayload,
    userId?: string,
    roleId?: string
) => {
    const currentUserId = String(userId ?? "");
    const assigneeIds = (report.assignedTo ?? []).map((id) =>
        String(typeof id === "object" && id ? (id as { _id?: string })._id ?? id : id)
    );
    if (currentUserId && assigneeIds.includes(currentUserId)) return true;

    const currentRoleId = String(roleId ?? "");
    const assignedRoleId = report.assignedToRoleId ? String(report.assignedToRoleId) : "";
    return Boolean(
        !assigneeIds.length && currentRoleId && assignedRoleId && currentRoleId === assignedRoleId
    );
};

const IncidentReportList = ({
    t,
    lng,
    reportType = IncidentReportType.SITE,
    creatorUserType,
}: IncidentReportListProps) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [guardId, setGuardId] = useState("");
    const [siteFilterId, setSiteFilterId] = useState("");
    const [siteSupervisorFilterId, setSiteSupervisorFilterId] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

    // Read ?status= from URL query params and use as initial filter
    const searchParams = useSearchParams();
    const [statusFilter, setStatusFilter] = useState<string>(
        searchParams?.get("status") || ""
    );

    const handleSetStartDate = (date: Date | null) => setStartDate(date);
    const handleSetEndDate = (date: Date | null) => setEndDate(date);

    const handleExportExcel = async () => {
        try {
            setIsDownloadingExcel(true);
            const params = {
                search: searchText,
                guardId: guardId || undefined,
                siteId: siteFilterId || undefined,
                siteSupervisorId: siteSupervisorFilterId || undefined,
                reportType: creatorUserType ?? resolveIncidentReportCreatedByType(reportType),
                fromDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                toDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
            };
            const response = await exportIncidentReportsApi(params, ExportFormat.EXCEL, lng);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_excel_error") || "Error downloading Excel");
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `incident-report-${moment().format("YYYYMMDDHHmmss")}.xlsx`;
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
                search: searchText,
                guardId: guardId || undefined,
                siteId: siteFilterId || undefined,
                siteSupervisorId: siteSupervisorFilterId || undefined,
                reportType: creatorUserType ?? resolveIncidentReportCreatedByType(reportType),
                fromDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                toDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
            };
            const response = await exportIncidentReportsApi(params, ExportFormat.PDF, lng);
            if (!response || response.error) {
                toast.error(response?.message || t("common.download_pdf_error") || "Error downloading PDF");
                return;
            }
            const buffer = new Uint8Array(response);
            const blob = new Blob([buffer], { type: "application/pdf" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `incident-report-${moment().format("YYYYMMDDHHmmss")}.pdf`;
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

    const [openResponseModal, setOpenResponseModal] = useState(false);
    const [openViewResponseModal, setOpenViewResponseModal] = useState(false);
    const [openReportModal, setOpenReportModal] = useState(false);
    const [selectedReport, setSelectedReport] = useState<IncidentReportPayload | null>(null);
    const [viewReport, setViewReport] = useState<IncidentReportPayload | null>(null);
    const [editReport, setEditReport] = useState<IncidentReportPayload | null>(null);
    const [assignReport, setAssignReport] = useState<IncidentReportPayload | null>(null);
    const [historyReport, setHistoryReport] = useState<IncidentReportPayload | null>(null);
    const [selectedResponseOwner, setSelectedResponseOwner] = useState<"site" | "company">("company");

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const queryClient = useQueryClient();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const { responseOwner, contextId, isSiteUser } = resolveIncidentReportListContext(
        adminData,
        webUser
    );
    const siteId = isSiteUser ? contextId : adminData?.siteId || adminData?.site?._id || "";

    const invalidateIncidentSidebarCounts = () => {
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries(["todayAttendanceSummary"]);
    };

    const { data: siteDetails, isFetching: isSiteDetailsFetching } = useQuery(
        useMemo(() => ["site-details-for-incident-reports", siteId], [siteId]),
        async () => {
            const response = await getOneSite(siteId);
            if (response?.status === 2) {
                return undefined;
            }
            return response?.data;
        },
        {
            enabled: isSiteUser && !!siteId,
            refetchOnWindowFocus: false,
        }
    );

    const { data: profileData, isFetching: isProfileFetching } = useQuery(
        useMemo(() => ["profile-for-incident-reports"], []),
        async () => {
            const response = await getProfile();
            if (response?.status === 2) {
                return undefined;
            }
            return response?.data;
        },
        {
            enabled: isSiteUser,
            refetchOnWindowFocus: false,
        }
    );

    const editReportContext = editReport
        ? {
            companyId:
                typeof editReport.companyId === "string"
                    ? editReport.companyId
                    : editReport.companyId?._id,
            company:
                editReport.company ??
                (editReport.companyId && typeof editReport.companyId === "object"
                    ? {
                        _id: editReport.companyId._id,
                        name: editReport.companyId.name,
                        companyId: editReport.companyId._id,
                        companyName: editReport.companyId.name,
                    }
                    : undefined),
        }
        : null;

    const companyId = resolveSiteCompanyId(adminData, siteDetails, editReportContext, profileData);
    const companyName = resolveSiteCompanyName(adminData, siteDetails, profileData, editReportContext);
    const userId = adminData?._id || adminData?.id || "";
    const isCompanyContextLoading = isSiteUser && (isSiteDetailsFetching || isProfileFetching) && !companyId;
    const isSiteReportList = reportType === IncidentReportType.SITE;
    const isSitePortalOwnReportList =
        isSiteUser &&
        isSiteReportList &&
        (creatorUserType == null || creatorUserType === UserType.SITE_MANAGEMENT);
    const isSitePortalSiteReportList = isSiteUser && isSiteReportList;
    const showEmployeeNameColumn = !isSitePortalSiteReportList;
    const showSiteStatusColumn = !isSitePortalSiteReportList;
    const showResponseActions = !isSitePortalSiteReportList;

    const { data: guardData, isFetching: isGuardListFetching } = useQuery(
        useMemo(() => ["guard-list-for-incident-reports", responseOwner, contextId], [responseOwner, contextId]),
        async () => {
            const response = await getGuardList(
                isSiteResponseOwner(responseOwner) ? { siteId: contextId } : {}
            );
            if (response?.status === 2) {
                return [];
            }
            return (Array.isArray(response?.data) ? response.data : []).map((guard: any) => ({
                _id: guard._id,
                name: guard.name || "",
                email: guard.email,
            }));
        },
        {
            enabled:
                !!contextId &&
                (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("employee_list")),
            refetchOnWindowFocus: false,
        }
    );

    const showSiteFilter =
        !isSiteUser &&
        (creatorUserType === UserType.SITE_MANAGEMENT ||
            creatorUserType === UserType.SITE_SUPERVISOR ||
            reportType === IncidentReportType.SITE) &&
        (adminData?.userType !== UserType.COMPANY_ROLE ||
            permissions.includes("site_list") ||
            permissions.includes("site_supervisor_list"));

    const showSiteSupervisorFilter =
        !isSiteUser &&
        creatorUserType === UserType.SITE_SUPERVISOR &&
        (adminData?.userType !== UserType.COMPANY_ROLE ||
            permissions.includes("site_supervisor_list") ||
            permissions.includes("site_list"));

    const { data: siteManagementData } = useQuery(
        useMemo(() => ["site-list-for-incident-reports", contextId], [contextId]),
        async () => {
            const response = await sitesList({ isActive: "1", isPermission: true });
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? response.data : [];
        },
        {
            enabled: !!contextId && showSiteFilter,
            refetchOnWindowFocus: false,
        }
    );

    const { data: siteSupervisorData } = useQuery(
        useMemo(
            () => ["site-supervisor-list-for-incident-reports", contextId, siteFilterId],
            [contextId, siteFilterId]
        ),
        async () => {
            const response = await siteSupervisorList({
                isActive: "1",
                ...(siteFilterId ? { siteId: siteFilterId } : {}),
            });
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data) ? response.data : [];
        },
        {
            enabled: !!contextId && showSiteSupervisorFilter,
            refetchOnWindowFocus: false,
        }
    );

    const listRequestParams = useMemo(
        () =>
            buildIncidentReportListRequestParams({
                responseOwner,
                contextId,
                currentPage,
                limit,
                searchText,
                guardId,
                siteFilterId,
                siteSupervisorFilterId,
                reportType,
                creatorUserType,
                status: statusFilter || undefined,
            }),
        [
            responseOwner,
            contextId,
            currentPage,
            limit,
            searchText,
            guardId,
            siteFilterId,
            siteSupervisorFilterId,
            reportType,
            creatorUserType,
            statusFilter,
        ]
    );

    const {
        data: listData,
        isLoading: isListLoading,
        isError,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "incident-reports-list",
                responseOwner,
                contextId,
                currentPage,
                limit,
                searchText,
                guardId,
                siteFilterId,
                siteSupervisorFilterId,
                reportType,
                creatorUserType,
                startDate,
                endDate,
                statusFilter,
            ],
            [
                responseOwner,
                contextId,
                currentPage,
                limit,
                searchText,
                guardId,
                siteFilterId,
                siteSupervisorFilterId,
                reportType,
                creatorUserType,
                startDate,
                endDate,
                statusFilter,
            ]
        ),
        async () => {
            const response = await listIncidentReportsApi({
                ...listRequestParams,
                fromDate: startDate ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD") : undefined,
                toDate: endDate ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD") : undefined,
            });

            if (response?.status === 2) {
                handleIncidentReportListApiError(response, t);
                throw new Error("incident-reports-list-failed");
            }

            setTotal(response?.meta?.total || 0);
            return response?.data || [];
        },
        {
            enabled: !!contextId,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
            // Avoid endless retry loops when the API fails intermittently.
            retry: 1,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const resolveRowResponseOwner = (report: IncidentReportPayload): "site" | "company" => {
        // Site Management assigned by company → use companyResponse only (store + view)
        if (
            Number(adminData?.userType) === UserType.SITE_MANAGEMENT &&
            isAssignedToSiteManagementType(report)
        ) {
            return "company";
        }
        return responseOwner;
    };

    const handleOpenResponse = (report: IncidentReportPayload) => {
        if (!canManageIncidentReportResponse(report)) {
            toast.error(t("incident_report.closed_by_company_no_response"));
            return;
        }
        // Company portal: assigned to site → site management responds on companyResponse from site panel
        if (!isSiteUser && isAssignedToSiteManagementType(report)) {
            toast.error(
                t("incident_report.assigned_site_response_only") ||
                    "This incident is assigned to site management. Only the assigned site can respond."
            );
            return;
        }

        setSelectedResponseOwner(resolveRowResponseOwner(report));
        setSelectedReport(report);
        setOpenResponseModal(true);
    };

    const handleCloseResponse = () => {
        setOpenResponseModal(false);
        setSelectedReport(null);
        setSelectedResponseOwner(responseOwner);
    };

    const handleOpenViewResponse = (report: IncidentReportPayload) => {
        setViewReport(report);
        setOpenViewResponseModal(true);
    };

    const handleCloseViewResponse = () => {
        setOpenViewResponseModal(false);
        setViewReport(null);
    };

    const handleOpenReportModal = () => {
        setEditReport(null);
        setOpenReportModal(true);
    };

    const handleCloseReportModal = () => {
        setOpenReportModal(false);
        setEditReport(null);
    };

    const handleEditReport = (report: IncidentReportPayload) => {
        setEditReport(report);
        setOpenReportModal(true);
    };

    const handleDeleteReport = async (report: IncidentReportPayload) => {
        console.log(report);
        const confirmed = await Swal.fire({
            title: t("incident_report.delete_confirm_title"),
            text: t("incident_report.delete_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteIncidentReportApi({
                        incidentReportId: report?._id as string,
                    });

                    if (response?.status === 2) {
                        Swal.showValidationMessage(
                            resolveIncidentReportMutationErrorMessage(response, t, "delete")
                        );
                        return false;
                    }

                    return true;
                } catch (error: any) {
                    Swal.showValidationMessage(error.message || t("common.failedToDelete"));
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            toast.success(t("incident_report.delete_success"));
            invalidateIncidentSidebarCounts();
            refetch();
        }
    };

    const permissionContext = {
        userType: adminData?.userType,
        permissions,
    };

    const canViewList = canViewIncidentReportList({
        userType: adminData?.userType,
        permissions,
    });

    const canAddEditResponse = canAddEditIncidentReportResponse({
        userType: adminData?.userType,
        permissions,
    });

    const columns: ColumnDef<IncidentReportPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        ...((!isSiteUser || creatorUserType === UserType.SITE_SUPERVISOR)
            ? [
                {
                    accessorKey:
                        creatorUserType === UserType.SITE_SUPERVISOR
                            ? "siteSupervisorId.name"
                            : "site.name",
                    header:
                        creatorUserType === UserType.SITE_SUPERVISOR
                            ? t("site.site_supervisor") || t("site_supervisor") || "Site Supervisor"
                            : t("site.site_management") || t("site_management") || "Site Management",
                    cell: ({ row }: { row: { original: IncidentReportPayload } }) => {
                        const isSupervisorColumn = creatorUserType === UserType.SITE_SUPERVISOR;
                        const supervisorName =
                            typeof row.original.siteSupervisorId === "object"
                                ? row.original.siteSupervisorId?.name
                                : undefined;
                        const siteName =
                            row.original.site?.name ||
                            row.original.siteId?.name ||
                            (typeof row.original.siteManagementId === "object"
                                ? row.original.siteManagementId?.name
                                : undefined);

                        return (
                            <EntityDetailLink
                                kind={isSupervisorColumn ? "siteSupervisor" : "site"}
                                name={isSupervisorColumn ? supervisorName || siteName : siteName}
                                entityId={
                                    isSupervisorColumn
                                        ? resolveEntityId(row.original.siteSupervisorId) ||
                                          resolveEntityId(row.original.siteId) ||
                                          resolveEntityId(row.original.site)
                                        : resolveEntityId(row.original.siteId) ||
                                          resolveEntityId(row.original.site) ||
                                          resolveEntityId(row.original.siteManagementId)
                                }
                                lng={lng}
                                webUser={webUser}
                                companyId={companyId}
                            />
                        );
                    },
                } as ColumnDef<IncidentReportPayload>,
            ]
            : []),
        ...(reportType === IncidentReportType.GUARD
            ? [
                {
                    accessorKey: "guard.name",
                    header: t("notes.employee_name"),
                    cell: ({ row }: { row: { original: IncidentReportPayload } }) => (
                        <EntityDetailLink
                            kind="guard"
                            name={
                                row.original.guard?.name ||
                                (typeof row.original.guardId === "object"
                                    ? (row.original.guardId as { name?: string })?.name
                                    : undefined) ||
                                row.original.user?.name
                            }
                            entityId={
                                resolveEntityId(row.original.guardId) ||
                                resolveEntityId(row.original.guard) ||
                                resolveEntityId(row.original.user)
                            }
                            lng={lng}
                            webUser={webUser}
                            companyId={companyId}
                        />
                    ),
                } as ColumnDef<IncidentReportPayload>,
            ]
            : []),

        {
            accessorKey: "title",
            header: t("incident_report.title"),
            cell: ({ row }) => {
                const value = row.original.title || row.original.subject || "-";
                const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "incidentTypeId",
            header: t("incident_report.incident_type"),
            cell: ({ row }) => {
                const type = row.original.incidentTypeId;
                const value =
                    typeof type === "object" && type
                        ? getLocalizedText(type.title, lng)
                        : "-";
                return <div>{value}</div>;
            },
        },
        {
            accessorKey: "assignedTo",
            header: t("ticket.assigned_to"),
            cell: ({ row }) => {
                const value = getIncidentAssignedToLabel(
                    row.original,
                    t("site.site_management") || "Site Management"
                );
                const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "incidentDate",
            header: t("incident_report.date_time"),
            cell: ({ row }) => {
                const value = row.original.incidentDate;
                return value ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A") : "-";
            },
        },
        {
            accessorKey: "createdAt",
            header: t("ticket.created_at"),
            cell: ({ row }) => {
                const value = row.original.createdAt;
                return value ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A") : "-";
            },
        },
        ...(reportType !== IncidentReportType.SITE || creatorUserType === UserType.SITE_SUPERVISOR
            ? [
                {
                    id: "siteStatus",
                    accessorFn: (row: IncidentReportPayload) => resolveSiteIncidentStatus(row),
                    header: t("incident_report.site_status"),
                    enableSorting: true,
                    cell: ({ row }: { row: { original: IncidentReportPayload } }) => {
                        return <IncidentStatusBadge status={resolveSiteIncidentStatus(row.original)} t={t} />;
                    },
                } as ColumnDef<IncidentReportPayload>,
            ]
            : []),
        {
            id: "companyStatus",
            accessorFn: (row) => resolveCompanyIncidentStatus(row),
            header: t("incident_report.company_status"),
            enableSorting: true,
            cell: ({ row }) => {
                return <IncidentStatusBadge status={resolveCompanyIncidentStatus(row.original)} t={t} />;
            },
        },
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => {
                const rowResponseOwner = resolveRowResponseOwner(row.original);
                const responseData = resolveIncidentReportResponse(row.original, rowResponseOwner);
                const hasResponse = hasIncidentReportResponse(responseData);
                const currentUserId = String(adminData?._id || adminData?.id || contextId || "");
                const reportSiteManagementId = String(
                    typeof row.original.siteManagementId === "object" && row.original.siteManagementId
                        ? (row.original.siteManagementId as { _id?: string })._id || ""
                        : row.original.siteManagementId || ""
                );
                const assignedToSiteManagement =
                    isAssignedToSiteManagementType(row.original) &&
                    (isIncidentAlreadyAssigned(row.original) || Boolean(reportSiteManagementId));
                // Assigned site user (by assignedTo and/or siteManagementId)
                const assignedToThisSiteManagement =
                    Number(adminData?.userType) === UserType.SITE_MANAGEMENT &&
                    assignedToSiteManagement &&
                    (isIncidentAssignedToCurrentUser(row.original, currentUserId) ||
                        (Boolean(reportSiteManagementId) && reportSiteManagementId === currentUserId));
                // Assigned to site → company panel never shows response icon (site panel uses companyResponse)
                const companyBlockedWhileAssignedToSite = !isSiteUser && isAssignedToSiteManagementType(row.original);
                // Site Management on assigned incidents uses companyResponse — block only when company closed
                const isResponseClosedForOwner = assignedToThisSiteManagement
                    ? isCompanyResponseClosed(row.original)
                    : isSiteUser
                      ? isSiteResponseClosed(row.original)
                      : isCompanyResponseClosed(row.original);
                const companyHasActed =
                    isSiteUser &&
                    !assignedToThisSiteManagement &&
                    hasCompanyTakenActionOnIncidentReport(row.original);
                const canRespondToAssignedIncident = isSiteUser
                    ? assignedToThisSiteManagement ||
                      Number(adminData?.userType) === UserType.SITE_SUPERVISOR
                    : !isIncidentAlreadyAssigned(row.original) ||
                      isIncidentAssignedToCurrentUser(
                          row.original,
                          currentUserId,
                          (adminData as { roleId?: string } | undefined)?.roleId
                      );
                const canManageResponse =
                    canManageIncidentReportResponse(row.original) &&
                    !companyHasActed &&
                    !isResponseClosedForOwner &&
                    !companyBlockedWhileAssignedToSite &&
                    (canRespondToAssignedIncident || assignedToThisSiteManagement);
                const canEdit = canEditSiteIncidentReport({
                    report: row.original,
                    ...permissionContext,
                });
                const canDelete = canDeleteSiteIncidentReport({
                    report: row.original,
                    ...permissionContext,
                });

                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightSecondary"
                                        onClick={() => handleOpenViewResponse(row.original)}
                                    >
                                        <EyeIcon size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("general_module.view")}</p>
                                </TooltipContent>
                            </Tooltip>
                            {!isSiteUser &&
                                !isIncidentAlreadyAssigned(row.original) &&
                                !isCompanyResponseClosed(row.original) &&
                                ([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY].includes(adminData?.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData?.userType) && permissions.includes("incident_report_assign"))) && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSuccess"
                                            onClick={() => setAssignReport(row.original)}
                                        >
                                            <UserPlus size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("incident_report.assign_incident")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                            {!isSiteUser &&
                                ([UserType.ADMIN, UserType.SUB_ADMIN, UserType.COMPANY].includes(adminData?.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData?.userType) && permissions.includes("incident_report_history"))) && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => setHistoryReport(row.original)}
                                        >
                                            <History size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("incident_report.assignment_history") || "Assignment History"}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                            {canManageResponse &&
                                (showResponseActions || assignedToThisSiteManagement) &&
                                (canAddEditResponse || assignedToThisSiteManagement) && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => handleOpenResponse(row.original)}
                                        >
                                            <MessageSquareText className="w-4 h-4" />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>
                                            {hasResponse
                                                ? t("incident_report.edit_report")
                                                : t("incident_report.add_response")}
                                        </p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                            {canEdit && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => handleEditReport(row.original)}
                                        >
                                            <Edit size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("incident_report.edit_report")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                            {canDelete && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightDanger"
                                            onClick={() => handleDeleteReport(row.original)}
                                        >
                                            <Trash2 size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.delete")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    const isSiteSideCreatorList =
        creatorUserType === UserType.SITE_MANAGEMENT ||
        creatorUserType === UserType.SITE_SUPERVISOR ||
        (isSiteUser && reportType === IncidentReportType.SITE);

    const showGuardFilter =
        !isSiteSideCreatorList &&
        (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("employee_list"));

    if (!contextId) {
        return (
            <div className="flex items-center justify-center min-h-[300px] text-muted-foreground">
                {t("incident_report.missing_context")}
            </div>
        );
    }

    return (
        <>
            {isListLoading ? (
                <Loading />
            ) : (
                <DataTable
                    tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                    columns={columns}
                    data={listData || []}
                    searchKey="title description"
                    searchPlaceholder={t("incident_report.search_placeholder")}
                    onSearch={handleSearch}
                    totalCount={total}
                    currentPage={currentPage}
                    limit={limit}
                    totalPages={Math.ceil(total / limit) || 1}
                    onPageChange={handlePageChange}
                    handleLimitChange={handleLimitChange}
                    showCheckbox={false}
                    showPagination
                    isLoading={isListLoading}
                    loadingComponent={<Loading />}
                    emptyState={
                        <div className="py-10 text-center text-muted-foreground">
                            {isError
                                ? t("incident_report.load_failed")
                                : t("incident_report.no_reports_found")}
                        </div>
                    }
                    headerFilters={
                        <>
                            {showGuardFilter && (
                                <GuardSearchSelect
                                    guards={guardData || []}
                                    value={guardId}
                                    onChange={(value: string) => {
                                        setGuardId(value === "all" ? "" : value);
                                        setCurrentPage(1);
                                    }}
                                    placeholder={t("scheduling.select_guard") || "Select Employee"}
                                    searchPlaceholder={t("guard_module.search_employee") || "Search employee..."}
                                    noResultsText={t("general_module.no_guards_found")}
                                    extraOption={{ _id: "all", name: t("common.all") }}
                                    clearSentinelId="all"
                                    triggerClassName="input-class text-muted w-[160px] h-10 text-sm"
                                />
                            )}
                            {/* ── Status Filter ─── */}
                            <Select
                                value={statusFilter}
                                onValueChange={(value) => {
                                    setStatusFilter(value === "all" || value === " " ? "" : value);
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="input-class text-muted h-10 w-[160px] shrink-0 text-sm">
                                    <SelectValue placeholder={t("common.select_status") || "Select Status"} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                        <SelectItem value={IncidentReportStatus.PENDING}>{t("incident_report.status_pending") || "Pending"}</SelectItem>
                                        <SelectItem value={IncidentReportStatus.UNDER_INVESTIGATION}>{t("incident_report.status_under_investigation") || "Under Investigation"}</SelectItem>
                                        <SelectItem value={IncidentReportStatus.CLOSE}>{t("incident_report.status_close") || "Closed"}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            <div>
                                <DatePickerRange
                                    noMaxDate={true}
                                    startDate={startDate}
                                    endDate={endDate}
                                    setStartDate={handleSetStartDate}
                                    setEndDate={handleSetEndDate}
                                    timezone={companyTimezone}
                                />
                            </div>
                            {showSiteFilter && (
                                <Select
                                    value={siteFilterId}
                                    onValueChange={(value) => {
                                        const next = value === "all" || value === " " ? "" : value;
                                        setSiteFilterId(next);
                                        setSiteSupervisorFilterId("");
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger
                                        className="input-class text-muted h-10 w-[240px] min-w-[240px] shrink-0 text-sm"
                                        title={t("site.select_site")}
                                    >
                                        <SelectValue placeholder={t("site.select_site")} />
                                    </SelectTrigger>
                                    <SelectContent
                                        showSearch={true}
                                        searchPlaceholder={t("site.search_site")}
                                    >
                                        <SelectGroup>
                                            <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                            {(siteManagementData || []).map((site: any) => (
                                                <SelectItem key={site._id} value={site._id}>
                                                    {site.name}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}
                            {showSiteSupervisorFilter && (
                                <Select
                                    value={siteSupervisorFilterId}
                                    onValueChange={(value) => {
                                        setSiteSupervisorFilterId(
                                            value === "all" || value === " " ? "" : value
                                        );
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger
                                        className="input-class text-muted h-10 w-[220px] min-w-[220px] shrink-0 text-sm"
                                        title={
                                            t("site.select_site_supervisor_filter") ||
                                            t("task.select_site_supervisor") ||
                                            "Select Site Supervisor"
                                        }
                                    >
                                        <SelectValue
                                            placeholder={
                                                t("site.select_site_supervisor_filter") ||
                                                t("task.select_site_supervisor") ||
                                                "Select Site Supervisor"
                                            }
                                        />
                                    </SelectTrigger>
                                    <SelectContent
                                        showSearch={true}
                                        searchPlaceholder={
                                            t("site.search_site_supervisor") ||
                                            "Search Site Supervisor..."
                                        }
                                    >
                                        <SelectGroup>
                                            <SelectItem value="all">{t("common.all") || "All"}</SelectItem>
                                            {(siteSupervisorData || []).map((supervisor: any) => (
                                                <SelectItem key={supervisor._id} value={supervisor._id}>
                                                    {supervisor.name}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}
                        </>
                    }
                    headerActions={
                        <div className="flex items-center gap-2 flex-wrap">
                            {total > 0 && (
                                <>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={handleExportExcel}
                                        disabled={isDownloadingExcel}
                                    >
                                        <Download className="mr-2 h-4 w-4" />
                                        {isDownloadingExcel ? t("common.downloading") || "Downloading..." : t("common.export_excel") || "Export Excel"}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleExportPdf}
                                        disabled={isDownloadingPdf}
                                    >
                                        <Download className="mr-2 h-4 w-4" />
                                        {isDownloadingPdf ? t("common.downloading") || "Downloading..." : t("common.export_pdf") || "Export PDF"}
                                    </Button>
                                </>
                            )}
                            {isSitePortalOwnReportList && (
                                <Button type="button" onClick={handleOpenReportModal}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t("incident_report.add_report")}
                                </Button>
                            )}
                        </div>
                    }
                />
            )}

            {(showResponseActions || adminData?.userType === UserType.SITE_MANAGEMENT) && (
                <IncidentReportResponse
                    open={openResponseModal}
                    close={handleCloseResponse}
                    report={selectedReport}
                    t={t}
                    responseOwner={selectedResponseOwner}
                    userType={adminData?.userType}
                    onSuccess={() => {
                        invalidateIncidentSidebarCounts();
                        refetch();
                    }}
                />
            )}

            <IncidentReportViewModal
                open={openViewResponseModal}
                close={handleCloseViewResponse}
                report={viewReport}
                t={t}
                companyTimezone={companyTimezone}
                showSiteName={!isSiteUser}
                reportType={reportType}
                lng={lng}
                webUser={webUser}
                companyId={companyId}
            />

            {(isSitePortalOwnReportList || editReport) && openReportModal && (
                <IncidentReportFormModal
                    open={openReportModal}
                    close={handleCloseReportModal}
                    editData={editReport}
                    siteId={editReport?.site?._id || editReport?.siteId?._id || siteId}
                    companyId={
                        (typeof editReport?.companyId === "string"
                            ? editReport.companyId
                            : editReport?.companyId?._id) ||
                        editReport?.company?._id ||
                        editReport?.company?.companyId ||
                        companyId
                    }
                    companyName={companyName}
                    userId={userId}
                    guards={guardData || []}
                    guardsLoading={isGuardListFetching || isCompanyContextLoading}
                    t={t}
                    onSuccess={() => {
                        handleCloseReportModal();
                        invalidateIncidentSidebarCounts();
                        refetch();
                    }}
                />
            )}

            <AssignIncidentReportModal
                open={!!assignReport}
                close={() => setAssignReport(null)}
                report={assignReport}
                t={t}
            />
            <IncidentReportAssignHistoryModal
                open={!!historyReport}
                close={() => setHistoryReport(null)}
                report={historyReport}
                t={t}
            />
        </>
    );
};

export default IncidentReportList;
