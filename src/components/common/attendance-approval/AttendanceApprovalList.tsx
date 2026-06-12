"use client";
import { Button } from "@/components/ui/button";
import { Check, EyeIcon, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { attendanceApprovalList, AttendanceApprovalPayload } from "@/actions/attendanceApprovalAction";
import AttendanceApprovalApproveModal from "@/modals/AttendanceApprovalApproveModal";
import AttendanceApprovalRejectModal from "@/modals/AttendanceApprovalRejectModal";
import {
    AttendanceApprovalStatus,
    AttendanceApprovalType,
    AttendanceRejectionActionType,
    UserType,
} from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { ATTENDANCE_CHECK_IN_OUT_DATETIME_FORMAT, formatAttendanceCheckInOutDateTime, formatDateInTimezone } from "@/helpers/timezoneHelper";
import {
    canUserActOnApproval,
    getActorStatusLabel,
    getActorStatusVariant,
    getApprovalActorStatus,
    getEffectiveApprovalStatus,
} from "@/helpers/attendanceApprovalStatusHelper";
const AttendanceApprovalList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [openApproveModal, setOpenApproveModal] = useState(false);
    const [editData, setEditData] = useState<AttendanceApprovalPayload | null>(null);
    const [approveData, setApproveData] = useState<AttendanceApprovalPayload | null>(null);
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

    const canApprove = (row: AttendanceApprovalPayload) =>
        canUserActOnApproval(row, adminData?.userType);

    const handleApprove = (data: AttendanceApprovalPayload) => {
        setApproveData(data);
        setOpenApproveModal(true);
    };

    const handleApproveModalClose = () => {
        setOpenApproveModal(false);
        setApproveData(null);
        refetch();
    };

    const getTypeLabel = (type: number) => {
        if (type === AttendanceApprovalType.EARLY_CHECK_OUT) return t("attendance.approval_type_early_checkout");
        return t("attendance.approval_type_late_checkin");
    };

    const getStatusLabel = (row: AttendanceApprovalPayload) => {
        const effectiveStatus = getEffectiveApprovalStatus(row);
        if (effectiveStatus === AttendanceApprovalStatus.APPROVED) return t("leave.approved");
        if (effectiveStatus === AttendanceApprovalStatus.PENDING) return t("leave.pending");
        if (effectiveStatus === AttendanceApprovalStatus.REJECTED) {
            if (row.rejectionActionType === AttendanceRejectionActionType.FULL_DAY_ABSENT) {
                return t("attendance.approval_reject_full_day_absent");
            }
            if (row.rejectionActionType === AttendanceRejectionActionType.HALF_DAY_LEAVE) {
                return t("attendance.approval_reject_half_day_leave");
            }
            if (row.rejectionActionType === AttendanceRejectionActionType.PENALTY_DEDUCTION) {
                return row.penaltyAmount
                    ? `${t("attendance.approval_reject_penalty_deduction")} (₹${row.penaltyAmount})`
                    : t("attendance.approval_reject_penalty_deduction");
            }
            return t("attendance.approval_reject_plain");
        }
        return "-";
    };

    const getStatusVariant = (status: number) => {
        const variants: Record<number, string> = {
            [AttendanceApprovalStatus.PENDING]: "lightWarning",
            [AttendanceApprovalStatus.APPROVED]: "lightSuccess",
            [AttendanceApprovalStatus.REJECTED]: "lightDanger",
        };
        return variants[status] || "lightWarning";
    };

    const formatDateTime = (value?: string) => formatAttendanceCheckInOutDateTime(value, companyTimezone);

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
            cell: ({ row }) => (
                <div className="space-y-1">
                    <div>{getTypeLabel(row.original.type)}</div>
                    {row.original.isRepeatCheckIn && (
                        <Badge variant="lightWarning" className="text-xs">
                            {t("attendance.approval_again_checkin")}
                        </Badge>
                    )}
                    {row.original.isRepeatCheckOut && (
                        <Badge variant="lightWarning" className="text-xs">
                            {t("attendance.approval_again_checkout")}
                        </Badge>
                    )}
                </div>
            ),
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
            cell: ({ row, getValue }) => (
                <div className="space-y-1">
                    <div>{`${getValue() ?? 0} ${t("attendance.approval_minutes")}`}</div>
                    {row.original.isRepeatCheckIn && (
                        <Badge variant="lightWarning" className="text-xs">
                            {t("attendance.approval_again_checkin")}
                        </Badge>
                    )}
                    {row.original.isRepeatCheckOut && (
                        <Badge variant="lightWarning" className="text-xs">
                            {t("attendance.approval_again_checkout")}
                        </Badge>
                    )}
                </div>
            ),
        },
        {
            accessorKey: "siteStatus",
            header: t("attendance.approval_site_status"),
            cell: ({ row }) => {
                const { siteStatus } = getApprovalActorStatus(row.original);
                return (
                    <Badge variant={getActorStatusVariant(siteStatus) as any}>
                        {getActorStatusLabel(siteStatus, t)}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "companyStatus",
            header: t("attendance.approval_company_status"),
            cell: ({ row }) => {
                const { companyStatus } = getApprovalActorStatus(row.original);
                return (
                    <Badge variant={getActorStatusVariant(companyStatus) as any}>
                        {getActorStatusLabel(companyStatus, t)}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "effectiveStatus",
            header: t("attendance.approval_final_status"),
            cell: ({ row }) => {
                const effectiveStatus = getEffectiveApprovalStatus(row.original);
                return (
                    <Badge variant={getStatusVariant(effectiveStatus) as any}>
                        {getStatusLabel(row.original)}
                    </Badge>
                );
            },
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
            {openApproveModal && (
                <AttendanceApprovalApproveModal
                    open={openApproveModal}
                    close={handleApproveModalClose}
                    editData={approveData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
            {openModal && (
                <AttendanceApprovalRejectModal
                    open={openModal}
                    close={handleModalClose}
                    editData={editData}
                    companyTimezone={companyTimezone}
                    t={t}
                />
            )}
        </>
    );
};

export default AttendanceApprovalList;
