"use client";
import { Button } from "@/components/ui/button";
import { Edit, EyeIcon, History, Plus, Reply, Trash2, CheckCircle2, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { useParams, useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sitesList } from "@/actions/siteAction";
import { ExportFormat, UserType } from "@/actions/clientCommon";
import { complainListApi, deleteComplain, exportComplainApi, replyComplainStatus } from "@/actions/complainAction";
import {
    ComplainPayload,
    ComplainPriority,
    ComplainReviewStatus,
    ComplainStatus,
    ComplainType,
    isSiteSideComplainType,
} from "@/actions/complainTypes";
import ComplainModal from "@/modals/ComplainModal";
import ComplainReplayModal from "@/modals/ComplainReplayModal";
import ComplainHistoryModal from "@/modals/ComplainHistoryModal";
import ApproveComplainModal from "@/modals/ApproveComplainModal";
import {
    canShowComplainApproveButton,
    canShowComplainDeleteButton,
    canShowComplainReplyButton,
    getComplainApproveModalMode,
    getComplainAssignedToLabel,
    getComplainPriorityLabelKey,
    getComplainPriorityVariant,
    getComplainReviewStatusLabelKey,
    getComplainReviewStatusVariant,
    getComplainStatusLabelKey,
    getComplainStatusVariant,
} from "@/helpers/complainHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import DatePickerRange from "@/components/ui/DatePicker";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { toast } from "react-toastify";
import moment from "moment";

type ComplainListProps = {
    t: TranslationFunction;
    lng: string;
    complainType: ComplainType;
    /** Filter SITE complains by creator user type (company Site Management / Site Supervisor lists) */
    creatorUserType?: number;
    /** Site Management / Site Supervisor: own tickets vs assigned */
    listScope?: "own" | "assigned";
};

const ComplainList = ({
    t,
    lng,
    complainType,
    creatorUserType,
    listScope,
}: ComplainListProps) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone;
    const companyId = resolveCompanyIdForDetailLink(adminData);
    const queryClient = useQueryClient();

    const invalidateComplainPendingCounts = () => {
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries(["todayAttendanceSummary"]);
    };
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<ComplainPayload | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const [reviewStatusFilter, setReviewStatusFilter] = useState("");
    const [priorityFilter, setPriorityFilter] = useState("");
    const [siteId, setSiteId] = useState<string>("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const router = useRouter();
    const routeParams = useParams() as { webUser?: string };
    const webUser = routeParams?.webUser ?? "";
    const [openReplyModal, setOpenReplyModal] = useState(false);
    const [editReplyData, setEditReplyData] = useState<ComplainPayload | null>(null);
    const [openHistoryModal, setOpenHistoryModal] = useState(false);
    const [historyContextRow, setHistoryContextRow] = useState<ComplainPayload | null>(null);
    const [openApproveModal, setOpenApproveModal] = useState(false);
    const [approveContextRow, setApproveContextRow] = useState<ComplainPayload | null>(null);
    const [approveModalMode, setApproveModalMode] = useState<"approve" | "reassign">("approve");
    const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);
    const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

    const { data: siteData } = useQuery(
        useMemo(() => ["siteList"], []),
        async () => {
            const response = await sitesList({});
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled:
                complainType !== ComplainType.GUARD &&
                complainType !== ComplainType.SITE_SUPERVISOR &&
                adminData?.userType !== UserType.SITE_MANAGEMENT &&
                (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_list")),
            refetchOnWindowFocus: false,
        }
    );

    const {
        data: listData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "complain-list",
                currentPage,
                limit,
                searchText,
                filterOption,
                reviewStatusFilter,
                priorityFilter,
                siteId,
                complainType,
                creatorUserType,
                listScope,
                startDate,
                endDate,
            ],
            [
                currentPage,
                limit,
                searchText,
                filterOption,
                reviewStatusFilter,
                priorityFilter,
                siteId,
                complainType,
                creatorUserType,
                listScope,
                startDate,
                endDate,
            ]
        ),
        async () => {
            const response = await complainListApi({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                reviewStatus: reviewStatusFilter,
                priority: priorityFilter,
                ...(complainType === ComplainType.GUARD ? {} : { siteId }),
                complainType,
                ...(creatorUserType ? { creatorUserType } : {}),
                ...(listScope ? { listScope } : {}),
                fromDate: startDate
                    ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD")
                    : undefined,
                toDate: endDate
                    ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD")
                    : undefined,
            });
            if (response?.status == 2) {
                handleApiError(response);
            }
            setTotal(response.meta.total);
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const buildExportParams = () => ({
        search: searchText || undefined,
        status: filterOption || undefined,
        reviewStatus: reviewStatusFilter || undefined,
        priority: priorityFilter || undefined,
        ...(complainType === ComplainType.GUARD ? {} : { siteId: siteId || undefined }),
        complainType,
        ...(creatorUserType ? { creatorUserType } : {}),
        fromDate: startDate
            ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD")
            : undefined,
        toDate: endDate
            ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD")
            : undefined,
    });

    const handleExport = async (exportType: ExportFormat) => {
        const isExcel = exportType === ExportFormat.EXCEL;
        try {
            isExcel ? setIsDownloadingExcel(true) : setIsDownloadingPdf(true);
            const response = await exportComplainApi(buildExportParams(), exportType);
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
            const typeLabel = isSiteSideComplainType(complainType) ? "site" : "employee";
            link.download = `complain-${typeLabel}-report-${moment().format("YYYYMMDDHHmmss")}.${extension}`;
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

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1); // Reset to first page when changing limit
    };

    const handleSetStartDate = (date: Date | null) => {
        setStartDate(date);
        setCurrentPage(1);
    };

    const handleSetEndDate = (date: Date | null) => {
        setEndDate(date);
        setCurrentPage(1);
    };

    const handleEditData = (data: ComplainPayload) => {
        setEditData(data);
        setOpenModal(true);
    };

    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleViewData = (data: ComplainPayload) => {
        const base = webUser ? `/${lng}/${webUser}` : `/${lng}`;
        router.push(`${base}/complain/details?id=${data?._id}`);
    };

    const handleOpenHistory = (data: ComplainPayload) => {
        setHistoryContextRow(data);
        setOpenHistoryModal(true);
    };

    const handleOpenApprove = (data: ComplainPayload, mode: "approve" | "reassign" = "approve") => {
        setApproveContextRow(data);
        setApproveModalMode(mode);
        setOpenApproveModal(true);
    };

    const handleApproveModalClose = () => {
        setOpenApproveModal(false);
        setApproveContextRow(null);
    };

    const handleHistoryModalClose = () => {
        setOpenHistoryModal(false);
        setHistoryContextRow(null);
    };

    const handleEditReplyData = (data: ComplainPayload) => {
        setEditReplyData(data);
        setOpenReplyModal(true);
    };

    // Handle modal close
    const handleReplayModalClose = () => {
        setOpenReplyModal(false);
        setEditReplyData(null);
    };

    const handleStatusChange = async (data: ComplainPayload) => {
        const statusOptions: { value: string; label: string }[] = [
            ...(data?.status === ComplainStatus.PENDING ? [{ value: String(ComplainStatus.PENDING), label: t("complain.pending") }] : []),
            { value: String(ComplainStatus.IN_PROGRESS), label: t("complain.in_progress") },
            { value: String(ComplainStatus.RESOLVED), label: t("complain.resolved") },
        ];
        const currentStatus = String(data?.status ?? ComplainStatus.IN_PROGRESS);
        const optionsHtml = statusOptions
            .map(
                ({ value, label }) =>
                    `<option value="${value}" ${value === currentStatus ? "selected" : ""}>${label}</option>`
            )
            .join("");

        const result = await Swal.fire({
            title: t("complain.change_status_title"),
            icon: "question",
            iconColor: "#3b82f6",
            html: `
                <div>
                    <p class="mb-3 text-sm text-gray-500 dark:text-gray-300">
                        ${t("complain.change_status_text")}
                    </p>
                    <label for="swal-status-select" class="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-200">
                        ${t("complain.select_new_status")}
                    </label>
                    <select
                        id="swal-status-select"
                        class="w-full h-10 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-primary focus:ring-2 focus:ring-primary/30 dark:border-gray-600 dark:bg-sidebar dark:text-white"
                    >
                        ${optionsHtml}
                    </select>
                </div>
            `,
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            focusConfirm: false,
            customClass: {
                popup: "rounded-xl",
                htmlContainer: "!px-2",
                actions: "!mt-4",
            },
            preConfirm: async () => {
                const select = document.getElementById("swal-status-select") as HTMLSelectElement | null;
                const newStatus = select?.value;
                if (!newStatus) {
                    Swal.showValidationMessage(t("complain.select_new_status"));
                    return false;
                }
                if (Number(newStatus) === Number(data?.status)) {
                    return { unchanged: true };
                }
                try {
                    const response = await replyComplainStatus({
                        complainId: data._id,
                        status: Number(newStatus),
                        reply: data.reply || "",
                    });
                    if (response.status == 2) {
                        Swal.showValidationMessage(
                            response.error?.error || t("common.failedToUpdate")
                        );
                        return false;
                    }
                    return { success: true };
                } catch (error: any) {
                    Swal.showValidationMessage(error.message || t("common.failedToUpdate"));
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        const value = result?.value as { success?: boolean; unchanged?: boolean } | undefined;
        if (result.isConfirmed && value?.success) {
            Swal.fire(t("common.success"), t("complain.change_status_success"), "success");
            invalidateComplainPendingCounts();
            refetch();
        }
    };

    const handleDelete = async (data: ComplainPayload) => {
        const confirmed = await Swal.fire({
            title: t("complain.deleteConfirmTitle"),
            text: t("complain.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteComplain(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("complain.deleteSuccess"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            invalidateComplainPendingCounts();
            refetch();
        }
    };

    // Define table columns
    const columns: ColumnDef<ComplainPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        ...(adminData?.userType !== UserType.SITE_MANAGEMENT ||
        complainType === ComplainType.GUARD ||
        listScope === "assigned"
            ? [
                {
                    accessorKey: "user.name",
                    header:
                        complainType === ComplainType.GUARD
                            ? t("guard_module.guard_name")
                            : complainType === ComplainType.SITE_SUPERVISOR ||
                                creatorUserType === UserType.SITE_SUPERVISOR
                                ? (t("site.site_supervisor") || "Site Supervisor")
                                : (t("site.site_management") || "Site Management"),
                    cell: ({ row }: { row: { original: ComplainPayload } }) => (
                        <EntityDetailLink
                            kind={
                                row.original.user?.userType === UserType.SITE_MANAGEMENT ||
                                row.original.user?.userType === UserType.SITE_SUPERVISOR
                                    ? "site"
                                    : "guard"
                            }
                            name={row.original.user?.name}
                            entityId={resolveEntityId(row.original.user)}
                            lng={lng}
                            webUser={webUser}
                            companyId={companyId}
                        />
                    ),
                },
            ]
            : []),
        {
            accessorKey: "subject",
            header: t("ticket.subject"),
            cell: ({ getValue }) => {
                const value = getValue() as string;
                const truncated = value.length > 30 ? value.slice(0, 30) + "..." : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "priority",
            header: t("complain.priority") || "Priority",
            cell: ({ row }) => {
                const priority = row.original.priority;
                return (
                    <Badge variant={getComplainPriorityVariant(priority)}>
                        {t(getComplainPriorityLabelKey(priority))}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "description",
            header: t("shifting.description"),
            cell: ({ getValue }) => {
                const value = getValue() as string;
                const truncated = value.length > 30 ? value.slice(0, 30) + "..." : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        ...(adminData?.userType === UserType.COMPANY
            ? [
                {
                    accessorKey: "assignedTo",
                    header: t("complain.assigned_to"),
                    cell: ({ row }: { row: { original: ComplainPayload } }) => {
                        const label = getComplainAssignedToLabel(
                            row.original,
                            t("complain.pending"),
                            t("company")
                        );
                        return <TableTruncatedCell value={label} />;
                    },
                },
              ]
            : []),
        ...(adminData?.userType !== UserType.SITE_MANAGEMENT
            ? [
                {
                    accessorKey: "reviewStatus",
                    header: t("complain.review_status"),
                    cell: ({ row }: { row: { original: ComplainPayload } }) => {
                        const reviewStatus = row.original.reviewStatus ?? ComplainReviewStatus.PENDING_REVIEW;
                        return (
                            <Badge variant={getComplainReviewStatusVariant(reviewStatus)}>
                                {t(getComplainReviewStatusLabelKey(reviewStatus))}
                            </Badge>
                        );
                    },
                },
              ]
            : []),
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data = row.original;
                const statusInfo = {
                    label: t(getComplainStatusLabelKey(data?.status)),
                    variant: getComplainStatusVariant(data?.status),
                };
                const canChangeStatus =
                    data?.status !== ComplainStatus.RESOLVED &&
                    data?.status !== ComplainStatus.CLOSED &&
                    canShowComplainReplyButton(data, adminData.userType, permissions);
                return (
                    <div>
                        {canChangeStatus ? (
                            <button
                                type="button"
                                onClick={() => handleStatusChange(data)}
                                className="cursor-pointer focus:outline-none"
                                title={t("complain.change_status_title")}
                            >
                                <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                            </button>
                        ) : (
                            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        )}
                    </div>
                );
            },
        },
        {
            accessorKey: "createdAt",
            header: t("ticket.created_at"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A");
            },
        },
    ];
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("complaint_view_details") ||
            permissions.includes("complaint_reply"));
    {
        (isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {canShowComplainApproveButton(row.original, adminData.userType) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightSuccess"
                                                    onClick={() =>
                                                        handleOpenApprove(
                                                            row.original,
                                                            getComplainApproveModalMode(row.original)
                                                        )
                                                    }
                                                >
                                                    <CheckCircle2 size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>
                                                    {getComplainApproveModalMode(row.original) === "reassign"
                                                        ? t("complain.reassign_complaint")
                                                        : t("complain.approve_complaint")}
                                                </p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                {canShowComplainReplyButton(row.original, adminData.userType, permissions) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() => handleEditReplyData(row.original)}
                                                >
                                                    <Reply size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("complain.reply")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("complaint_view_details"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() => handleViewData(row.original)}
                                                >
                                                    <EyeIcon size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("general_module.view")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        (permissions.includes("complaint_view_details") ||
                                            permissions.includes("complaint_reply")))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightSecondary"
                                                    onClick={() => handleOpenHistory(row.original)}
                                                >
                                                    <History size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("complain.history_title")}</p>
                                            </TooltipContent>
                                    </Tooltip>
                                )}
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }
    {
        [UserType.GUARD].includes(adminData.userType) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightPrimary"
                                        onClick={() => handleViewData(row.original)}
                                    >
                                        <EyeIcon size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("general_module.view")}</p>
                                </TooltipContent>
                            </Tooltip>
                            {row.original.reviewStatus === ComplainReviewStatus.PENDING_REVIEW && (
                                <>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightPrimary"
                                                onClick={() => handleEditData(row.original)}
                                            >
                                                <Edit size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("general_module.edit")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                    {canShowComplainDeleteButton(
                                        row.original,
                                        adminData.userType,
                                        adminData.id ?? adminData._id
                                    ) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightDanger"
                                                    onClick={() => handleDelete(row.original)}
                                                >
                                                    <Trash2 size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("general_module.delete")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                                </>
                            )}
                        </div>
                    </TooltipProvider>
                ),
            });
    }
    {
        [UserType.SITE_MANAGEMENT].includes(adminData.userType) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    const canReply = canShowComplainReplyButton(row.original, adminData.userType, permissions);
                    const isSiteOwnTab = isSiteSideComplainType(complainType);

                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {canReply && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightPrimary"
                                                onClick={() => handleEditReplyData(row.original)}
                                            >
                                                <Reply size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("complain.reply")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => handleViewData(row.original)}
                                        >
                                            <EyeIcon size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.view")}</p>
                                    </TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => handleOpenHistory(row.original)}
                                        >
                                            <History size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("complain.history_title")}</p>
                                    </TooltipContent>
                                </Tooltip>
                                {isSiteOwnTab && (
                                    <>
                                        {row.original.reviewStatus === ComplainReviewStatus.PENDING_REVIEW && (
                                            <>
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            size="icon-sm"
                                                            variant="lightPrimary"
                                                            onClick={() => handleEditData(row.original)}
                                                        >
                                                            <Edit size={20} />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>{t("general_module.edit")}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                                {canShowComplainDeleteButton(
                                                    row.original,
                                                    adminData.userType,
                                                    adminData.id ?? adminData._id
                                                ) && (
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                size="icon-sm"
                                                                variant="lightDanger"
                                                                onClick={() => handleDelete(row.original)}
                                                            >
                                                                <Trash2 size={20} />
                                                            </Button>
                                                        </TooltipTrigger>
                                                        <TooltipContent>
                                                            <p>{t("general_module.delete")}</p>
                                                        </TooltipContent>
                                                    </Tooltip>
                                                )}
                                            </>
                                        )}
                                    </>
                                )}
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }
    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={listData || []}
                searchKey="subject description"
                searchPlaceholder={t("general_module.search")}
                onSearch={handleSearch}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={Math.ceil(total / limit)}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerDatePicker={
                    <DatePickerRange
                        className="!px-0 w-full"
                        noMaxDate
                        startDate={startDate}
                        endDate={endDate}
                        setStartDate={handleSetStartDate}
                        setEndDate={handleSetEndDate}
                        timezone={companyTimezone}
                    />
                }
                headerFilters={
                    <>
                        <Select
                            value={filterOption}
                            onValueChange={(value) => {
                                setFilterOption(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value=" ">{t("common.all")}</SelectItem>
                                        <SelectItem value="0">{t("complain.pending")}</SelectItem>
                                        <SelectItem value="1">{t("complain.in_progress")}</SelectItem>
                                        <SelectItem value="2">{t("complain.resolved")}</SelectItem>
                                        <SelectItem value="3">{t("complain.closed")}</SelectItem>
                                    </SelectGroup>
                            </SelectContent>
                        </Select>

                        <Select
                            value={priorityFilter}
                            onValueChange={(value) => {
                                setPriorityFilter(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("complain.select_priority") || t("complain.priority") || "Select Priority"} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value={String(ComplainPriority.LOW)}>
                                        {t("complain.priority_low") || "Low"}
                                    </SelectItem>
                                    <SelectItem value={String(ComplainPriority.MEDIUM)}>
                                        {t("complain.priority_medium") || "Medium"}
                                    </SelectItem>
                                    <SelectItem value={String(ComplainPriority.HIGH)}>
                                        {t("complain.priority_high") || "High"}
                                    </SelectItem>
                                    <SelectItem value={String(ComplainPriority.URGENT)}>
                                        {t("complain.priority_urgent") || "Urgent"}
                                    </SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {adminData?.userType === UserType.COMPANY && (
                            <Select
                                value={reviewStatusFilter}
                                onValueChange={(value) => {
                                    setReviewStatusFilter(value.trim());
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="input-class text-muted w-[180px]">
                                    <SelectValue placeholder={t("complain.review_status")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value=" ">{t("common.all")}</SelectItem>
                                        <SelectItem value="0">{t("complain.pending")}</SelectItem>
                                        <SelectItem value="1">{t("complain.approved")}</SelectItem>
                                        <SelectItem value="2">{t("complain.escalated")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        )}

                        {adminData?.userType !== UserType.SITE_MANAGEMENT &&
                            complainType !== ComplainType.GUARD &&
                            complainType !== ComplainType.SITE_SUPERVISOR && (
                            <>
                                {(adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_list")) && (
                                    <Select
                                        value={siteId}
                                        onValueChange={(value: string) => {
                                            setSiteId(value === "all" ? "" : value);
                                            setCurrentPage(1);
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted w-[220px] h-10 text-sm">
                                            <SelectValue placeholder={t("shifting.select_site") || "Select Site Management"} />
                                        </SelectTrigger>
                                        <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_site") || "Search Site Management..."}>
                                            <SelectGroup>
                                                <SelectItem value="all">{t("attendance.all_sites") || "All"}</SelectItem>
                                                {(siteData || []).map((site: any) => (
                                                    <SelectItem key={site._id} value={site._id}>
                                                        {site.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                )}
                            </>
                        )}
                    </>
                }
                headerActions={
                    <div className="flex flex-wrap items-center gap-2">
                        {!(
                            adminData?.userType === UserType.SITE_MANAGEMENT &&
                            isSiteSideComplainType(complainType)
                        ) &&
                            total > 0 && (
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
                        )}
                        {[UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(
                            Number(adminData?.userType)
                        ) &&
                            isSiteSideComplainType(complainType) &&
                            listScope !== "assigned" && (
                            <Button type="button" onClick={() => setOpenModal(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t("complain.add_complain")}
                            </Button>
                        )}
                    </div>
                }
            />

            {openModal && <ComplainModal open={openModal} close={handleModalClose} editData={editData} t={t} />}

            {openReplyModal && (
                <ComplainReplayModal open={openReplyModal} close={handleReplayModalClose} editData={editReplyData} t={t} />
            )}

            {openHistoryModal && historyContextRow && (
                <ComplainHistoryModal
                    open={openHistoryModal}
                    close={handleHistoryModalClose}
                    complainId={historyContextRow._id}
                    complainSubject={historyContextRow.subject ?? ""}
                    t={t}
                />
            )}

            {openApproveModal && approveContextRow && (
                <ApproveComplainModal
                    open={openApproveModal}
                    close={handleApproveModalClose}
                    complain={approveContextRow}
                    t={t}
                    mode={approveModalMode}
                />
            )}
        </>
    );
};

export default ComplainList;
