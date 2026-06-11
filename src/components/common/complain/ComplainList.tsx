"use client";
import { Button } from "@/components/ui/button";
import { Edit, EyeIcon, History, Plus, Reply, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { useParams, useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sitesList } from "@/actions/siteAction";
import { UserType } from "@/actions/clientCommon";
import { complainListApi, deleteComplain, replyComplainStatus } from "@/actions/complainAction";
import { ComplainPayload, ComplainType } from "@/actions/complainTypes";
import ComplainModal from "@/modals/ComplainModal";
import ComplainReplayModal from "@/modals/ComplainReplayModal";
import ComplainHistoryModal from "@/modals/ComplainHistoryModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

type ComplainListProps = {
    t: TranslationFunction;
    lng: string;
    /** Company / supervisor only: filter list by type. Omitted for site login (legacy API behaviour). */
    complainType?: ComplainType;
};

const ComplainList = ({ t, lng, complainType }: ComplainListProps) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<ComplainPayload | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const [siteId, setSiteId] = useState<string>("");
    const router = useRouter();
    const routeParams = useParams() as { webUser?: string };
    const webUser = routeParams?.webUser ?? "";
    const [openReplyModal, setOpenReplyModal] = useState(false);
    const [editReplyData, setEditReplyData] = useState<ComplainPayload | null>(null);
    const [openHistoryModal, setOpenHistoryModal] = useState(false);
    const [historyContextRow, setHistoryContextRow] = useState<ComplainPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone;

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
                adminData?.userType !== UserType.SITES &&
                (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list")),
            refetchOnWindowFocus: false,
        }
    );

    const {
        data: listData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["complain-list", currentPage, limit, searchText, filterOption, siteId, complainType ?? "default"],
            [currentPage, limit, searchText, filterOption, siteId, complainType]
        ),
        async () => {
            const response = await complainListApi({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                ...(complainType === ComplainType.GUARD ? {} : { siteId }),
                ...(complainType !== undefined ? { complainType } : {}),
            });
            console.log("response", response);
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

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1); // Reset to first page when changing limit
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
            { value: "1", label: t("complain.pending") },
            { value: "2", label: t("complain.in_progress") },
            { value: "3", label: t("complain.resolved") },
        ];
        const currentStatus = String(data?.status ?? "1");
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
            refetch();
        }
    };

    // Define table columns
    const columns: ColumnDef<ComplainPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        ...(adminData?.userType !== UserType.SITES
            ? [
                {
                    accessorKey: "user.name",
                    header:
                        complainType === ComplainType.GUARD
                            ? t("guard_module.guard_name")
                            : t("site.site_name"),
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
            accessorKey: "description",
            header: t("shifting.description"),
            cell: ({ getValue }) => {
                const value = getValue() as string;
                const truncated = value.length > 30 ? value.slice(0, 30) + "..." : value;
                return <div title={value}>{truncated}</div>;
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
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const statusMap: Record<number, { label: string; variant: string }> = {
                    1: { label: t("complain.pending"), variant: "lightWarning" },
                    2: { label: t("complain.in_progress"), variant: "lightPrimary" },
                    3: { label: t("complain.resolved"), variant: "lightSuccess" },
                    4: { label: t("complain.escalated"), variant: "lightDanger" },
                };
                const statusInfo: any = statusMap[data?.status] || { label: t("complain.unknown"), variant: "light" };
                const canChangeStatus =
                    data?.status !== 3 &&
                    ([UserType.COMPANY].includes(adminData.userType) ||
                        ([UserType.SUPERVISOR].includes(adminData.userType) &&
                            permissions.includes("complaint_reply")));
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
    ];
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.SUPERVISOR].includes(adminData.userType) &&
        (permissions.includes("complaint_view_details") ||
            permissions.includes("complaint_reply") ||
            permissions.includes("complaint_delete"));
    {
        (isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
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
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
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
                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                        permissions.includes("complaint_reply"))) && (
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
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                        permissions.includes("complaint_delete"))) && (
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
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }
    {
        [UserType.SITES].includes(adminData.userType) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    return (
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
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete(row.original)}>
                                            <Trash2 size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.delete")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }
    return (
        <>
            <DataTable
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
                isLoading={isFetching}
                loadingComponent={<Loading />}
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
                                    <SelectItem value="1">{t("complain.pending")}</SelectItem>
                                    <SelectItem value="2">{t("complain.in_progress")}</SelectItem>
                                    <SelectItem value="3">{t("complain.resolved")}</SelectItem>
                                    <SelectItem value="4">{t("complain.escalated")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {adminData?.userType !== UserType.SITES && complainType !== ComplainType.GUARD && (
                            <>
                                {(adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list")) && (
                                    <Select
                                        value={siteId || "all"}
                                        onValueChange={(value: string) => {
                                            setSiteId(value === "all" ? "" : value);
                                            setCurrentPage(1);
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted w-[160px] h-10 text-sm">
                                            <SelectValue placeholder={t("shifting.select_site")} />
                                        </SelectTrigger>
                                        <SelectContent showSearch={true} searchPlaceholder={t("guard_module.search_site") || "Search site..."}>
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
                    adminData?.userType === UserType.SITES && complainType === undefined ? (
                        <Button type="button" onClick={() => setOpenModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("complain.add_complain")}
                        </Button>
                    ) : null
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
        </>
    );
};

export default ComplainList;
