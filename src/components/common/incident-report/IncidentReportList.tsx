"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, MessageSquareText, Plus, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { DataTable } from "../tables/DataTable";
import Loading from "../loader";
import { GuardSearchSelect } from "@/components/common/guard/GuardSearchSelect";
import { listIncidentReportsApi, deleteIncidentReportApi } from "@/actions/incidentReportAction";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import { IncidentReportType } from "@/actions/incidentReportTypes";
import { getGuardList, getProfile } from "@/actions/authAction";
import { getOneSite } from "@/actions/siteAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { handleApiError } from "@/lib/validation";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ChevronLeft } from "lucide-react";
import { IncidentReportFormModal } from "./IncidentReportForm";
import IncidentReportResponse from "./IncidentReportResponse";
import { Badge } from "@/components/ui/badge";
import {
    canDeleteSiteIncidentReport,
    canEditSiteIncidentReport,
    canManageIncidentReportResponse,
    getIncidentReportActionLabel,
    getIncidentReportStatusInfo,
    hasIncidentReportResponse,
    matchesIncidentReportType,
} from "./incidentReportStatus";
import { resolveSiteCompanyId, resolveSiteCompanyName } from "./incidentReportAddress";
import { resolveIncidentReportMutationErrorMessage } from "./incidentReportMutationErrors";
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
}

const IncidentReportViewDetails = ({
    report,
    t,
    companyTimezone,
    showSiteName = true,
}: {
    report: IncidentReportPayload;
    t: (key: string) => string;
    companyTimezone: string;
    showSiteName?: boolean;
}) => {
    const statusInfo = getIncidentReportStatusInfo(report.status, t);
    const title = report.title || report.subject || "-";
    const employeeName = report.guard?.name || report.guardId?.name || report.user?.name || "-";

    const renderResponseSection = (response?: IncidentReportPayload["siteResponse"]) => {
        const actionLabel =
            response?.action === undefined || response?.action === null || response?.action === ""
                ? "-"
                : getIncidentReportActionLabel(response.action, t);
        const responseText = response?.response?.trim() || "-";

        return (
            <div className="pt-4 mt-2 border-t border-border/50">
                <IncidentReportDetailRow label={t("incident_report.action")}>{actionLabel}</IncidentReportDetailRow>
                <IncidentReportDetailRow label={t("incident_report.response")}>{responseText}</IncidentReportDetailRow>
                <div className="pt-3">
                    <p className="text-sm font-medium text-muted-foreground mb-2">
                        {t("incident_report.documents_attachments")}
                    </p>
                    <IncidentReportViewAttachments documents={response?.document} t={t} />
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-1">
            {showSiteName && (
                <IncidentReportDetailRow label={t("site.site_name")}>
                    {report.site?.name || report.siteId?.name || "-"}
                </IncidentReportDetailRow>
            )}

            <IncidentReportDetailRow label={t("notes.employee_name")}>{employeeName}</IncidentReportDetailRow>
            <IncidentReportDetailRow label={t("incident_report.title")}>{title}</IncidentReportDetailRow>
            <IncidentReportDetailRow label={t("shifting.description")}>
                {report.description || "-"}
            </IncidentReportDetailRow>
            <IncidentReportDetailRow label={t("ticket.created_at")}>
                {report.createdAt
                    ? formatDateInTimezone(report.createdAt, companyTimezone, "DD MMM YYYY, hh:mm A")
                    : "-"}
            </IncidentReportDetailRow>
            <IncidentReportDetailRow label={t("general_module.status")}>
                <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>
            </IncidentReportDetailRow>

            <div className="pt-3">
                <p className="text-sm font-medium text-muted-foreground mb-2">
                    {t("incident_report.documents_attachments")}
                </p>
                <IncidentReportViewAttachments
                    documents={
                        report?.document ||
                        report?.siteResponse?.document ||
                        report?.companyResponse?.document ||
                        []
                    }
                    t={t}
                />
            </div>

            {renderResponseSection(report.siteResponse)}
            {renderResponseSection(report.companyResponse)}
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
}: {
    open: boolean;
    close: () => void;
    report: IncidentReportPayload | null;
    t: (key: string) => string;
    companyTimezone: string;
    showSiteName?: boolean;
}) => {
    if (!open || !report) return null;

    return (
        <Dialog open={open} onOpenChange={close}>
            <DialogContent className="max-h-[100dvh] sm:max-h-[90vh] flex flex-col overflow-hidden p-0 sm:max-w-2xl">
                <div className="flex items-center justify-between px-4 py-4 bg-white dark:bg-background border-b shrink-0">
                    <Button variant="ghost" size="icon-sm" onClick={close} className="-ml-1">
                        <ChevronLeft size={20} />
                    </Button>
                    <span className="font-bold text-lg">{t("incident_report.report_details")}</span>
                    <div className="w-8" />
                </div>

                <div className="overflow-y-auto flex-1 px-4 pb-4 pt-3 custom-scrollbar">
                    <IncidentReportViewDetails
                        report={report}
                        t={t}
                        companyTimezone={companyTimezone}
                        showSiteName={showSiteName}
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

const IncidentReportList = ({ t, lng, reportType = IncidentReportType.SITE }: IncidentReportListProps) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [guardId, setGuardId] = useState("");
    const [openResponseModal, setOpenResponseModal] = useState(false);
    const [openViewResponseModal, setOpenViewResponseModal] = useState(false);
    const [openReportModal, setOpenReportModal] = useState(false);
    const [selectedReport, setSelectedReport] = useState<IncidentReportPayload | null>(null);
    const [viewReport, setViewReport] = useState<IncidentReportPayload | null>(null);
    const [editReport, setEditReport] = useState<IncidentReportPayload | null>(null);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const { responseOwner, contextId, isSiteUser } = resolveIncidentReportListContext(adminData);
    const siteId = isSiteUser ? contextId : adminData?.siteId || adminData?.site?._id || "";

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
            return response?.data;
        },
        {
            enabled:
                !!contextId &&
                (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list")),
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
                reportType,
            }),
        [responseOwner, contextId, currentPage, limit, searchText, guardId, reportType]
    );

    const {
        data: listData,
        isFetching,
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
                reportType,
            ],
            [responseOwner, contextId, currentPage, limit, searchText, guardId, reportType]
        ),
        async () => {
            const response = await listIncidentReportsApi(listRequestParams);

            if (response?.status === 2) {
                handleIncidentReportListApiError(response, t);
                throw new Error("incident-reports-list-failed");
            }

            const filteredRecords = (response?.data || []).filter((report) =>
                matchesIncidentReportType(report, reportType)
            );

            setTotal(response?.meta?.total || filteredRecords.length);
            return filteredRecords;
        },
        {
            enabled: !!contextId,
            refetchOnWindowFocus: isSiteUser && !openResponseModal && !openReportModal,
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

    const handleOpenResponse = (report: IncidentReportPayload) => {
        if (!canManageIncidentReportResponse(report)) {
            toast.error(t("incident_report.closed_by_company_no_response"));
            return;
        }

        setSelectedReport(report);
        setOpenResponseModal(true);
    };

    const handleCloseResponse = () => {
        setOpenResponseModal(false);
        setSelectedReport(null);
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
            refetch();
        }
    };

    const permissionContext = {
        userType: adminData?.userType,
        permissions,
    };

    const columns: ColumnDef<IncidentReportPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        ...(!isSiteUser
            ? [
                  {
                      accessorKey: "site.name",
                      header: t("site.site_name"),
                      cell: ({ row }: { row: { original: IncidentReportPayload } }) => (
                          <div>{row.original.site?.name || row.original.siteId?.name || "-"}</div>
                      ),
                  } as ColumnDef<IncidentReportPayload>,
              ]
            : []),
        ...(showEmployeeNameColumn
            ? [
                  {
                      accessorKey: "guard.name",
                      header: t("guard_module.guard_name"),
                      cell: ({ row }: { row: { original: IncidentReportPayload } }) => (
                          <div>
                              {row.original?.guard?.name ||
                                  row.original?.guardId?.name ||
                                  row.original?.user?.name ||
                                  "-"}
                          </div>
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
            accessorKey: "description",
            header: t("shifting.description"),
            cell: ({ row }) => {
                const value = row.original.description || "-";
                const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                return <div title={value}>{truncated}</div>;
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
        ...(showSiteStatusColumn
            ? [
                  {
                      id: "siteStatus",
                      accessorFn: (row) => row.siteResponse?.action ?? "",
                      header: t("incident_report.site_status"),
                      enableSorting: true,
                      cell: ({ row }: { row: { original: IncidentReportPayload } }) => {
                          const statusInfo = getIncidentReportStatusInfo(row.original.siteResponse?.action, t);
                          return <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>;
                      },
                  } as ColumnDef<IncidentReportPayload>,
              ]
            : []),
        {
            id: "companyStatus",
            accessorFn: (row) => row.companyResponse?.action ?? "",
            header: t("incident_report.company_status"),
            enableSorting: true,
            cell: ({ row }) => {
                const statusInfo = getIncidentReportStatusInfo(row.original.companyResponse?.action, t);
                return <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>;
            },
        },
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => {
                const responseData = resolveIncidentReportResponse(row.original, responseOwner);
                const hasResponse = hasIncidentReportResponse(responseData);
                const canManageResponse = canManageIncidentReportResponse(row.original);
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
                            {canManageResponse && showResponseActions && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="sm"
                                            variant="lightPrimary"
                                            onClick={() => handleOpenResponse(row.original)}
                                        >
                                            <MessageSquareText className="w-4 h-4" />
                                            <span className="ml-1 hidden sm:inline">
                                                {hasResponse
                                                    ? t("incident_report.edit_response")
                                                    : t("incident_report.add_response")}
                                            </span>
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        {hasResponse
                                            ? t("incident_report.edit_response")
                                            : t("incident_report.add_response")}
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

    const showGuardFilter =
        adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list");

    if (!contextId) {
        return (
            <div className="flex items-center justify-center min-h-[300px] text-muted-foreground">
                {t("incident_report.missing_context")}
            </div>
        );
    }

    return (
        <>
            {isFetching && !listData ? (
                <Loading />
            ) : (
                <DataTable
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
                    isLoading={isFetching}
                    loadingComponent={<Loading />}
                    emptyState={
                        <div className="py-10 text-center text-muted-foreground">
                            {isError ? t("incident_report.load_failed") : t("incident_report.no_reports_found")}
                        </div>
                    }
                    headerFilters={
                        showGuardFilter ? (
                            <GuardSearchSelect
                                guards={guardData || []}
                                value={guardId || "all"}
                                onChange={(value: string) => {
                                    setGuardId(value === "all" ? "" : value);
                                    setCurrentPage(1);
                                }}
                                placeholder={t("scheduling.select_guard")}
                                searchPlaceholder={t("guard_module.search_site_here")}
                                noResultsText={t("general_module.no_guards_found")}
                                extraOption={{ _id: "all", name: t("common.all") }}
                                clearSentinelId="all"
                                triggerClassName="input-class text-muted w-[160px] h-10 text-sm"
                            />
                        ) : undefined
                    }
                    headerActions={
                        isSiteUser && isSiteReportList ? (
                            <Button type="button" onClick={handleOpenReportModal}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t("incident_report.add_report")}
                            </Button>
                        ) : undefined
                    }
                />
            )}

            {showResponseActions && (
                <IncidentReportResponse
                    open={openResponseModal}
                    close={handleCloseResponse}
                    report={selectedReport}
                    t={t}
                    responseOwner={responseOwner}
                    onSuccess={() => refetch()}
                />
            )}

            <IncidentReportViewModal
                open={openViewResponseModal}
                close={handleCloseViewResponse}
                report={viewReport}
                t={t}
                companyTimezone={companyTimezone}
                showSiteName={!isSiteUser}
            />

            {(isSiteUser || editReport) && openReportModal && (isSiteReportList || editReport) && (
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
                        refetch();
                    }}
                />
            )}
        </>
    );
};

export default IncidentReportList;
