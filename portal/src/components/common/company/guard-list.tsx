"use client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, EyeIcon, KeyRound } from "lucide-react";
import { useMemo, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "react-query";
import { getGuardDetailsList } from "@/actions/authAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import TaskDetailsModal from "@/modals/TaskDetailsModal";
import ChangePasswordModal from "../guard/ChangePasswordModal";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import moment from "moment";
import { useRouter, useSearchParams } from "next/navigation";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";

type Guard = {
    _id: string;
    profileImage?: string;
    name: string;
    email: string;
    isActive: boolean;
    joinDate: string;
    guardType: string;
};

const GuardDetailsList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [taskDetailsModal, setTaskDetailsModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [viewMode, setViewMode] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [changePasswordModal, setChangePasswordModal] = useState(false);
    const [selectedGuard, setSelectedGuard] = useState<{ id: string; name: string } | null>(null);
    const router = useRouter();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const companyId: any = searchParams.get("id");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const queryClient = useQueryClient();

    const { data: guardDetailsData, isLoading: isListLoading } = useQuery(
        useMemo(
            () => ["taskdetails-list", companyId, searchText, currentPage, limit, statusFilter],
            [companyId, searchText, currentPage, limit, statusFilter]
        ),
        async () => {
            const response = await getGuardDetailsList(companyId);
            setTotal(response.meta.total);
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const handleModalClose = () => {
        setTaskDetailsModal(false);
        setEditData(null);
        setViewMode(false);
    };

    const handleViewData = (data: Guard) => {
        // setViewData(data)
        router.push(`guard/view?id=${data?._id}`);
    };

    const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (limit: number) => {
        setLimit(limit);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    const handleChangePassword = (guard: Guard) => {
        setSelectedGuard({ id: guard._id, name: guard.name });
        setChangePasswordModal(true);
    };

    const handleRefreshUserData = useCallback(() => {
        // Refetch guard list if needed
    }, [queryClient]);

    const handleChangePasswordModalClose = () => {
        setSelectedGuard(null);
        setChangePasswordModal(false);
    };

    const columns: ColumnDef<Guard>[] = [
        {
            accessorKey: "id",
            header: t("guard_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "name",
            header: t("guard_module.name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "email",
            header: t("guard_module.email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.email} />,
        },
        {
            accessorKey: "guardType.title",
            header: t("guard_module.guard_type"),
        },
        {
            accessorKey: "guard.joinDate",
            header: t("guard_module.join_date"),
            cell: ({ getValue }) => {
                const value = getValue();
                return value ? moment(value as string).format("DD-MM-YYYY") : "-";
            },
        },
        {
            accessorKey: "isActive",
            header: t("guard_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                return (
                    <button className="btn btn-link">
                        <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isActive === 1 ? "Active" : "Inactive"}
                        </Badge>
                    </button>
                );
            },
        },
        {
            id: "actions",
            header: t("guard_module.actions"),
            cell: ({ row }) => {
                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button size="icon-sm" variant="lightSecondary" onClick={() => handleViewData(row.original)}>
                                        <EyeIcon size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("guard_module.view")}</p>
                                </TooltipContent>
                            </Tooltip>

                            {[UserType.SUB_ADMIN].includes(adminData.userType) && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button size="icon-sm" variant="lightPrimary" onClick={() => handleChangePassword(row.original)}>
                                            <KeyRound size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("guard_module.change_password")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={guardDetailsData?.data || []}
                searchKey="guard.name"
                searchPlaceholder={t("common.search")}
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
                headerActions={
                    <Button className={"ps-2"} size={"sm"} onClick={() => router.back()}>
                        <ArrowLeft className="me-1" /> {t("general_module.back")}
                    </Button>
                }
            />

            {/* Add the TaskModal component here - this was missing! */}
            {taskDetailsModal && (
                <TaskDetailsModal
                    open={taskDetailsModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                    viewMode={viewMode}
                />
            )}

            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}

            {changePasswordModal && selectedGuard && (
                <ChangePasswordModal
                    isOpen={changePasswordModal}
                    onClose={handleChangePasswordModalClose}
                    userId={selectedGuard.id}
                    userName={selectedGuard.name}
                    userType="guard"
                    userGoogle2faStatus={adminData?.google2faStatus || 2}
                    onRefreshUserData={handleRefreshUserData}
                    t={t}
                />
            )}
        </>
    );
};

export default GuardDetailsList;
