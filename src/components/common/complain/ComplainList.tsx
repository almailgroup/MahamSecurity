"use client";
import { Button } from "@/components/ui/button";
import { Edit, EyeIcon, Plus, Reply, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { sitesList } from "@/actions/siteAction";
import { UserType } from "@/actions/clientCommon";
import { complainListApi, ComplainPayload, deleteComplain } from "@/actions/complainAction";
import ComplainModal from "@/modals/ComplainModal";
import ComplainReplayModal from "@/modals/ComplainReplayModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { convertToArabicNumerals } from "@/utils/numeralUtils";

const ComplainList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<ComplainPayload | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const [siteId, setSiteId] = useState<string>("");
    const router = useRouter();
    const [openReplyModal, setOpenReplyModal] = useState(false);
    const [editReplyData, setEditReplyData] = useState<ComplainPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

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
            () => ["complain-list", currentPage, limit, searchText, filterOption, siteId],
            [currentPage, limit, searchText, filterOption, siteId]
        ),
        async () => {
            const response = await complainListApi({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                siteId: siteId,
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
        router.push(`complain/details?id=${data?._id}`);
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
                    header: t("site.site_name"),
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
                return (
                    <div>
                        <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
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
                    const data = row.original;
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
                    const data = row.original;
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

                        {adminData?.userType !== UserType.SITES && (
                            <>
                                {(adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list")) && (
                                    <Select
                                        value={siteId}
                                        onValueChange={(value: string) => {
                                            setSiteId(value === "all" ? "" : value);
                                            setCurrentPage(1);
                                        }}
                                    >
                                        <SelectTrigger className="input-class text-muted w-[160px]">
                                            <SelectValue placeholder={t("shifting.select_site")} />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectItem value="all">{t("common.all")}</SelectItem>{" "}
                                                {siteData?.map((site: any) => (
                                                    <SelectItem key={site._id} value={site._id} className="text-sm">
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
                    adminData?.userType === UserType.SITES ? (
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
        </>
    );
};

export default ComplainList;
