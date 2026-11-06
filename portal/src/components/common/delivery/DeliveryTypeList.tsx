"use client";

import { useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit, Plus } from "lucide-react";
import Swal from "sweetalert2";
import { listDeliveryTypes, updateDeliveryTypeStatus } from "@/actions/deliveryAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import DeliveryTypeModal from "@/modals/DeliveryTypeModal";
import { handleApiError } from "@/lib/validation";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { getLocalizedText } from "@/utils/multiLangUtils";

const DeliveryTypeList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<{ _id: string; title: unknown } | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [statusFilter, setStatusFilter] = useState("");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const canAdd =
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("delivery_type_add"));
    const canUpdate =
        [UserType.COMPANY].includes(adminData.userType) ||
        ([UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("delivery_type_update"));

    const { data: listData, isLoading: isListLoading, refetch } = useQuery(
        ["deliveryTypeList", searchText, currentPage, limit, statusFilter],
        async () => {
            const response = await listDeliveryTypes({
                search: searchText,
                page: currentPage,
                limit,
                isActive: statusFilter === "all" || !statusFilter ? undefined : statusFilter,
            });
            if (response?.status === 2) handleApiError(response);
            return response;
        },
        { keepPreviousData: true, refetchOnWindowFocus: false }
    );

    const handleChangeStatus = async (row: any) => {
        const nextLabel = row.isActive === 1 ? t("common.inactive") : t("common.active");
        const confirmed = await Swal.fire({
            title: t("delivery.type_status_title"),
            text: `${t("delivery.type_status_text")} ${nextLabel} ${getLocalizedText(row.title, lng)}?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                const response = await updateDeliveryTypeStatus(row._id);
                if (response?.status === 2) {
                    Swal.fire(t("common.error"), response?.error?.error || t("common.failed"), "error");
                    return false;
                }
                Swal.fire(t("common.success"), response?.message || t("delivery.type_saved"), "success");
                return true;
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
        if (confirmed.isConfirmed) refetch();
    };

    const columns: ColumnDef<any>[] = [
        {
            accessorKey: "id",
            header: t("asset_category.id"),
            cell: ({ row }) => formatTableRowIndex(row.index, limit, currentPage, lng),
        },
        {
            accessorKey: "title",
            header: t("delivery.type_name"),
            cell: ({ row }) => getLocalizedText(row.original.title, lng),
        },
        {
            accessorKey: "isActive",
            header: t("common.status"),
            cell: ({ row }) => {
                const data = row.original;
                const badge = (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );
                if (!canUpdate) return badge;
                return (
                    <button type="button" onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        {badge}
                    </button>
                );
            },
        },
    ];

    if (canUpdate) {
        columns.push({
            id: "actions",
            header: t("common.action"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="icon-sm"
                                variant="lightPrimary"
                                onClick={() => {
                                    setEditData({ _id: String(row.original._id), title: row.original.title });
                                    setModalOpen(true);
                                }}
                            >
                                <Edit size={20} />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t("common.edit")}</TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            ),
        });
    }

    return (
        <>
            <DataTable
                columns={columns}
                data={listData?.data || []}
                searchKey="title"
                searchPlaceholder={t("common.search")}
                onSearch={(value) => {
                    setSearchText(value);
                    setCurrentPage(1);
                }}
                totalCount={listData?.meta?.total || 0}
                currentPage={currentPage}
                limit={limit}
                totalPages={Math.ceil((listData?.meta?.total || 0) / limit) || 1}
                onPageChange={setCurrentPage}
                handleLimitChange={(value) => {
                    setLimit(value);
                    setCurrentPage(1);
                }}
                showCheckbox={false}
                showPagination
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerFilters={
                    <Select
                        value={statusFilter}
                        onValueChange={(value) => {
                            setStatusFilter(value.trim());
                            setCurrentPage(1);
                        }}
                    >
                        <SelectTrigger className="input-class w-[150px] text-muted">
                            <SelectValue placeholder={t("common.select_status")} />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectItem value="all">{t("common.all")}</SelectItem>
                                <SelectItem value="1">{t("common.actived")}</SelectItem>
                                <SelectItem value="2">{t("common.inactived")}</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
                headerActions={
                    canAdd && (
                        <Button
                            type="button"
                            onClick={() => {
                                setEditData(null);
                                setModalOpen(true);
                            }}
                        >
                            <Plus className="mr-2 h-4 w-4" />
                            {t("delivery.add_type")}
                        </Button>
                    )
                }
            />
            <DeliveryTypeModal
                open={modalOpen}
                close={() => {
                    setModalOpen(false);
                    setEditData(null);
                }}
                editData={editData}
                t={t}
            />
        </>
    );
};

export default DeliveryTypeList;
