"use client";
import { Button } from "@/components/ui/button";
import { Check, EyeIcon, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    approveAttendanceApproval,
    attendanceApprovalList,
    AttendanceApprovalPayload,
} from "@/actions/attendanceApprovalAction";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import { AttendanceApprovalStatus, AttendanceApprovalType, UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import moment from "moment-timezone";

const AttendanceApprovalList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<AttendanceApprovalPayload | null>(null);
    const [filterOption, setFilterOption] = useState("1");
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    const { data: listData, isFetching, refetch } = useQuery(
        useMemo(
            () => ["attendance-approval-list", currentPage, limit, searchText, filterOption],
            [currentPage, limit, searchText, filterOption]
        ),
        async () => {
            const response = await attendanceApprovalList({
                page: currentPage,
                limit,
                status: filterOption.trim() || undefined,
            });

            if (response?.status == 2) {
                handleApiError(response);
                return { data: [], meta: { total: 0 } };
            }

            return response;
        },
        {
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                if (data?.meta?.total !== undefined) {
                    setTotal(data.meta.total);
                }
            },
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handlePageChange = (page: number) => setCurrentPage(page);

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const handleRejectData = (data: AttendanceApprovalPayload) => {
        setEditData(data);
        setOpenModal(true);
    };

    const handleViewData = (data: AttendanceApprovalPayload) => {
        router.push(`attendance-approval/details?id=${data?._id}`);
    };

    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const canApprove = (row: AttendanceApprovalPayload) => {
        if (row.status !== AttendanceApprovalStatus.PENDING) return false;
        if (adminData?.userType === UserType.COMPANY) return !row.companyApprovedBy;
        if (adminData?.userType === UserType.SITES) return !row.siteApprovedBy;
        return false;
    };

    const handleApprove = async (data: AttendanceApprovalPayload) => {
        const confirmed = await Swal.fire({
            title: t("attendance.approval_confirm_title"),
            text: t("attendance.approval_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await approveAttendanceApproval({ approvalRequestId: data._id });
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("attendance.approval_failed"), "error");
                        return false;
                    }
                    Swal.fire(t("common.success"), response.message || t("attendance.approval_success"), "success");
                    return true;
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("attendance.approval_failed"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const getTypeLabel = (type: number) => {
        if (type === AttendanceApprovalType.EARLY_CHECK_OUT) return t("attendance.approval_type_early_checkout");
        return t("attendance.approval_type_late_checkin");
    };

    const getStatusLabel = (status: number) => {
        const labels: Record<number, string> = {
            [AttendanceApprovalStatus.PENDING]: t("leave.pending"),
            [AttendanceApprovalStatus.APPROVED]: t("leave.approved"),
            [AttendanceApprovalStatus.REJECTED]: t("leave.rejected"),
        };
        return labels[status] || "-";
    };

    const getStatusVariant = (status: number) => {
        const variants: Record<number, string> = {
            [AttendanceApprovalStatus.PENDING]: "lightWarning",
            [AttendanceApprovalStatus.APPROVED]: "lightSuccess",
            [AttendanceApprovalStatus.REJECTED]: "lightDanger",
        };
        return variants[status] || "lightWarning";
    };

    const formatDateTime = (value?: string) => {
        if (!value) return "-";
        return `${formatDateInTimezone(value, companyTimezone)} ${moment.tz(value, companyTimezone).format("HH:mm")}`;
    };

    const columns: ColumnDef<AttendanceApprovalPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        {
            accessorKey: "guard.name",
            header: t("attendance.guard_name"),
            cell: ({ row }) => row.original.guard?.name || "-",
        },
        {
            accessorKey: "type",
            header: t("attendance.approval_type"),
            cell: ({ getValue }) => getTypeLabel(Number(getValue())),
        },
        {
            accessorKey: "scheduledTime",
            header: t("attendance.approval_scheduled_time"),
            cell: ({ getValue }) => formatDateTime(getValue() as string),
        },
        {
            accessorKey: "actualTime",
            header: t("attendance.approval_actual_time"),
            cell: ({ getValue }) => formatDateTime(getValue() as string),
        },
        {
            accessorKey: "minutesDeviation",
            header: t("attendance.approval_deviation"),
            cell: ({ getValue }) => `${getValue() ?? 0} ${t("attendance.approval_minutes")}`,
        },
        {
            accessorKey: "siteApprovedBy",
            header: t("attendance.approval_site_status"),
            cell: ({ getValue }) => (
                <Badge variant={getValue() ? "lightSuccess" : "lightWarning"}>
                    {getValue() ? t("leave.approved") : t("leave.pending")}
                </Badge>
            ),
        },
        {
            accessorKey: "companyApprovedBy",
            header: t("attendance.approval_company_status"),
            cell: ({ getValue }) => (
                <Badge variant={getValue() ? "lightSuccess" : "lightWarning"}>
                    {getValue() ? t("leave.approved") : t("leave.pending")}
                </Badge>
            ),
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => (
                <Badge variant={getStatusVariant(row.original.status) as any}>
                    {getStatusLabel(row.original.status)}
                </Badge>
            ),
        },
    ];

    const canViewList = [UserType.COMPANY, UserType.SITES, UserType.SUPERVISOR].includes(adminData?.userType);

    if (canViewList) {
        columns.push({
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="icon-sm" variant="lightPrimary" onClick={() => handleViewData(row.original)}>
                                    <EyeIcon size={20} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{t("general_module.view")}</p>
                            </TooltipContent>
                        </Tooltip>

                        {canApprove(row.original) && (
                            <>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSuccess"
                                            onClick={() => handleApprove(row.original)}
                                        >
                                            <Check size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.approved")}</p>
                                    </TooltipContent>
                                </Tooltip>

                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightDanger"
                                            onClick={() => handleRejectData(row.original)}
                                        >
                                            <X size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.rejected")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </>
                        )}
                    </div>
                </TooltipProvider>
            ),
        });
    }

    return (
        <>
            <DataTable
                columns={columns}
                data={listData?.data || []}
                searchKey="guard.name"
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
                                <SelectItem value="1">{t("leave.pending")}</SelectItem>
                                <SelectItem value="2">{t("leave.approved")}</SelectItem>
                                <SelectItem value="3">{t("leave.rejected")}</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                }
            />
            {openModal && (
                <AttendanceApprovalRejectModal open={openModal} close={handleModalClose} editData={editData} t={t} />
            )}
        </>
    );
};

export default AttendanceApprovalList;
