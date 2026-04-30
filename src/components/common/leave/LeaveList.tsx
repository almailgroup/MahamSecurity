"use client";
import { Button } from "@/components/ui/button";
import { Check, Edit, EyeIcon, X } from "lucide-react";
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
import moment from "moment";
import LeaveRejectModal from "@/modals/LeaveRejectModal";
import DatePickerRange from "@/components/ui/DatePicker";
import { approveRejectLeave, leaveList, LeavePayload, siteLeaveList } from "@/actions/leaveAction";
import ApplyLeaveModal from "@/modals/ApplyLeaveModal";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { convertToArabicNumerals, convertToEnglishNumerals } from "@/utils/numeralUtils";

const LeaveListPage = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [openLeaveModal, setOpenLeaveModal] = useState(false);
    const [editData, setEditData] = useState<LeavePayload | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const router = useRouter();
    const [editLeaveData, setEditLeaveData] = useState<LeavePayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [filterLeave, setFilterLeave] = useState("");
    const [filterLeaveSite, setFilterLeaveSite] = useState("");
    const companyTimezone = adminData?.attendanceTimezone ?? "";

    // Fixed regular leave list query
    const {
        data: listData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["leave-list", currentPage, limit, searchText, filterOption, endDate, filterLeave],
            [currentPage, limit, searchText, filterOption, endDate, filterLeave]
        ),
        async () => {
            const response = await leaveList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                startDate: startDate ? convertToEnglishNumerals(startDate.toString(), lng) : undefined, // Convert Arabic numerals to English
                endDate: endDate ? convertToEnglishNumerals(endDate.toString(), lng) : undefined, // Convert Arabic numerals to English
                leaveType: filterLeave,
                isPermission: true,
                isAll: true,
            });

            if (response?.status == 2) {
                handleApiError(response);
                return []; // Return empty array on error
            }

            return response; // Return the full response
        },
        {
            enabled: adminData?.userType !== UserType.SITES,
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                // Move setTotal to onSuccess callback
                if (data?.meta?.total !== undefined) {
                    setTotal(data.meta.total);
                }
            },
        }
    );

    // Fixed site leave list query
    const { data: listSiteData, isFetching: isFetchingSiteData } = useQuery(
        useMemo(
            () => ["site-leave-list", currentPage, limit, searchText, filterOption, endDate, filterLeaveSite],
            [currentPage, limit, searchText, filterOption, endDate, filterLeaveSite]
        ),
        async () => {
            const response = await siteLeaveList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                startDate: startDate ? convertToEnglishNumerals(startDate.toString(), lng) : undefined, // Convert Arabic numerals to English
                endDate: endDate ? convertToEnglishNumerals(endDate.toString(), lng) : undefined, // Convert Arabic numerals to English
                leaveType: filterLeaveSite,
            });

            if (response?.status == 2) {
                handleApiError(response);
                return []; // Return empty array on error
            }

            return response; // Return the full response
        },
        {
            enabled: adminData?.userType === UserType.SITES,
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                // Move setTotal to onSuccess callback
                if (data?.meta?.total !== undefined) {
                    setTotal(data.meta.total);
                }
            },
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

    const handleRejectData = (data: LeavePayload) => {
        setEditData(data);
        setOpenModal(true);
    };
    const handleViewData = (data: LeavePayload) => {
        router.push(`leave/details?id=${data?._id}`);
    };
    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleLeaveApplyData = (data: LeavePayload) => {
        setEditLeaveData(data);
        setOpenLeaveModal(true);
    };

    const handleLeaveApplyModalClose = () => {
        setOpenLeaveModal(false);
        setEditLeaveData(null);
    };

    // approve leave
    const handleLeaveApprovedData = async (data: LeavePayload) => {
        const confirmed = await Swal.fire({
            title: t("leave.approveConfirmTitle"),
            text: t("leave.approveConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await approveRejectLeave({ leaveId: data?._id, status: 2 });
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("leave.failedToApprove"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("leave.approveSuccess"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("leave.failedToApprove"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const userNameColumn =
        adminData?.userType !== UserType.SITES
            ? {
                accessorKey: "userId.name",
                header: t("leave.user_name"),
            }
            : {
                accessorKey: "user.name",
                header: t("leave.user_name"),
            };

    const companyDateFormatter = useMemo(() => {
        if (!companyTimezone) return null;
        try {
            return new Intl.DateTimeFormat("en-GB", {
                timeZone: companyTimezone,
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
            });
        } catch {
            return null;
        }
    }, [companyTimezone]);

    const formatDateByCompanyTimezone = (dateValue?: string) => {
        if (!dateValue) return "-";
        const parsed = new Date(dateValue);
        if (Number.isNaN(parsed.getTime())) {
            return moment(dateValue).format("DD-MM-YYYY");
        }
        if (companyDateFormatter) {
            return companyDateFormatter.format(parsed).replace(/\//g, "-");
        }
        return moment(parsed).format("DD-MM-YYYY");
    };

    const columns: ColumnDef<LeavePayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        userNameColumn,
        {
            accessorKey: "leaveType",
            header: t("leave.leave_type"),
            cell: ({ getValue }) => {
                const leaveTypeKey = String(getValue()); // ensure it's string for translation keys like "1", "2"
                return t(`leave.types.${leaveTypeKey}`) || "-";
            },
        },
        {
            accessorKey: "totalDays",
            header: t("leave.total_days"),
        },
        {
            accessorKey: "leaveDate",
            header: t("leave.start_date"),
            cell: ({ getValue }) => {
                const value: any = getValue();
                const startdate = value?.[0]?.date;
                return formatDateByCompanyTimezone(startdate);
            },
        },
        {
            accessorKey: "leaveDate",
            header: t("leave.end_date"),
            cell: ({ getValue }) => {
                const value: any = getValue();
                const endDate = value?.[value?.length - 1]?.date;
                return formatDateByCompanyTimezone(endDate);
            },
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const variants: any = { 1: "lightWarning", 2: "lightSuccess", 3: "lightDanger", 4: "lightDanger" };
                const labels: any = {
                    1: t("leave.pending"),
                    2: t("leave.approved"),
                    3: t("leave.rejected"),
                    4: t("leave.cancelled"),
                };

                return (
                    <button className="btn btn-link">
                        <Badge variant={variants[data?.status]}>{labels[data?.status] || "-"}</Badge>
                    </button>
                );
            },
        },
    ];
    const isSite = [UserType.SITES].includes(adminData.userType);
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.SUPERVISOR].includes(adminData.userType) &&
        (permissions.includes("leave_view") ||
            permissions.includes("leave_update") ||
            permissions.includes("leave_status_update"));
    {
        (isSite || isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {([UserType.COMPANY, UserType.SITES].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                        permissions.includes("leave_view"))) && (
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
                                {String(row?.original?.status) === "1" && adminData?.userType !== UserType.SITES && (
                                    <>
                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                                permissions.includes("leave_update"))) && (
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            size="icon-sm"
                                                            variant="lightPrimary"
                                                            onClick={() => handleLeaveApplyData(row.original)}
                                                        >
                                                            <Edit size={20} />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent>
                                                        <p>{t("general_module.edit")}</p>
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}
                                        {([UserType.COMPANY].includes(adminData.userType) ||
                                            ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                                permissions.includes("leave_status_update"))) && (
                                                <>
                                                    <Tooltip>
                                                        <TooltipTrigger asChild>
                                                            <Button
                                                                size="icon-sm"
                                                                variant="lightSuccess"
                                                                onClick={() => handleLeaveApprovedData(row.original)}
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
                                    </>
                                )}
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }
    const isLoading = adminData?.userType === UserType.SITES ? isFetchingSiteData : isFetching;
    const tableData = adminData?.userType === UserType.SITES ? listSiteData?.data || [] : listData?.data || [];
    return (
        <>
            <DataTable
                columns={columns}
                data={tableData}
                searchKey="guard.name site.name shift.shiftName"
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
                isLoading={isLoading}
                loadingComponent={<Loading />}
                headerFilters={
                    <>
                        <div className="flex flex-wrap gap-2">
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
                                        <SelectItem value="4">{t("leave.cancelled")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>

                            {adminData?.userType !== UserType.SITES && (
                                <Select
                                    value={filterLeave}
                                    onValueChange={(value) => {
                                        setFilterLeave(value.trim());
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger className="input-class text-muted w-[160px]">
                                        <SelectValue placeholder={t("leave.select_leave_type")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value=" ">{t("common.all")}</SelectItem>
                                            <SelectItem value="1">{t("leavePolicy.paid_leave")}</SelectItem>
                                            <SelectItem value="2">{t("leavePolicy.unpaid_leave")}</SelectItem>
                                            <SelectItem value="3">{t("leavePolicy.compoff_leave")}</SelectItem>
                                            <SelectItem value="4">{t("leavePolicy.floater_leave")}</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}

                            {adminData?.userType === UserType.SITES && (
                                <Select
                                    value={filterLeaveSite}
                                    onValueChange={(value) => {
                                        setFilterLeaveSite(value.trim());
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger className="input-class text-muted w-[160px]">
                                        <SelectValue placeholder={t("leave.select_leave_type")} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value=" ">{t("common.all")}</SelectItem>
                                            <SelectItem value="1">{t("leavePolicy.paid_leave")}</SelectItem>
                                            <SelectItem value="2">{t("leavePolicy.unpaid_leave")}</SelectItem>
                                            <SelectItem value="3">{t("leavePolicy.compoff_leave")}</SelectItem>
                                            <SelectItem value="4">{t("leavePolicy.floater_leave")}</SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}

                            <div>
                                <DatePickerRange
                                    className="w-full !px-0"
                                    noMaxDate={true}
                                    startDate={startDate}
                                    endDate={endDate}
                                    setStartDate={setStartDate}
                                    setEndDate={setEndDate}
                                />
                            </div>
                        </div>
                    </>
                }
                headerActions={
                    <>
                        {([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("leave_add"))) && (
                                <Button onClick={() => setOpenLeaveModal(true)}>{t("leave.apply_leave")}</Button>
                            )}
                    </>
                }
            />
            {openModal && <LeaveRejectModal open={openModal} close={handleModalClose} editData={editData} t={t} />}
            {openLeaveModal && (
                <ApplyLeaveModal open={openLeaveModal} close={handleLeaveApplyModalClose} editData={editLeaveData} t={t} />
            )}
        </>
    );
};

export default LeaveListPage;
