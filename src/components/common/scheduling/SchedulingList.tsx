"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Edit, EyeIcon, Plus, Trash2, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import SchedulingModal from "@/modals/SchedulingModal";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    cancelScheduling,
    deleteScheduling,
    schedulingListApi,
    SchedulingPayload,
    siteSchedulingList,
} from "@/actions/schedulingAction";
import moment from "moment";
import { sitesList } from "@/actions/siteAction";
import { getGuardList } from "@/actions/authAction";
import DatePickerRange from "@/components/ui/DatePicker";
import SchedulingViewModal from "@/modals/SchedulingViewModal";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { convertToArabicNumerals, convertToEnglishNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

const SchedulingList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [editData, setEditData] = useState<SchedulingPayload | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const [siteId, setSiteId] = useState<string>("");
    const [guardId, setGuardId] = useState<string>("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [openViewModal, setViewOpenModal] = useState(false);
    const [viewData, setViewData] = useState<SchedulingPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";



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

    const { data: guardData } = useQuery(
        useMemo(() => ["guard-list"], []),
        async () => {
            const response = await getGuardList({});
            return response?.data;
        },
        {
            enabled: true && (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list")),
            refetchOnWindowFocus: false,
        }
    );

    const {
        data: listData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["scheduling-list", currentPage, limit, searchText, filterOption, siteId, guardId, endDate],
            [currentPage, limit, searchText, filterOption, siteId, guardId, endDate]
        ),
        async () => {
            const response = await schedulingListApi({
                search: searchText,
                page: currentPage,
                limit: limit,
                isCancel: filterOption,
                siteId: siteId,
                guardId: guardId,
                fromDate: startDate ? convertToEnglishNumerals(startDate.toString(), lng) : "", // Convert Arabic numerals to English
                toDate: endDate ? convertToEnglishNumerals(endDate.toString(), lng) : "", // Convert Arabic numerals to English
            });
            if (response?.status == 2) {
                handleApiError(response);
            }
            setTotal(response.meta.total);
            return response.data;
        },
        {
            enabled: adminData?.userType !== UserType.SITES,
            refetchOnWindowFocus: false,
        }
    );

    const { data: listSchedulingData, isFetching: isFetchingSiteData } = useQuery(
        useMemo(
            () => ["site-scheduling-list", currentPage, limit, searchText, endDate],
            [currentPage, limit, searchText, endDate]
        ),
        async () => {
            const response = await siteSchedulingList({
                search: searchText,
                page: currentPage,
                limit: limit,
                // isCancel: filterOption,
                // siteId: siteId,
                // guardId: guardId,
                fromDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                toDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
            });
            if (response?.status == 2) {
                handleApiError(response);
            }
            setTotal(response.meta.total);
            return response.data;
        },
        {
            enabled: adminData?.userType === UserType.SITES,
            refetchOnWindowFocus: false,
        }
    );

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const submitSearch = () => {
        handleSearch(searchInputValue);
    };

    const handleClearSearch = () => {
        setSearchInputValue("");
        handleSearch("");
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

    const handleEditData = (data: SchedulingPayload) => {
        setEditData(data);
        setOpenModal(true);
    };

    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleViewData = (data: SchedulingPayload) => {
        setViewData(data);
        setViewOpenModal(true);
    };

    const handleViewModalClose = () => {
        setViewOpenModal(false);
        setViewData(null);
    };

    // update status
    const handleChangeStatus = async (data: SchedulingPayload) => {
        const action = data.isCancel === 1 ? t("common.cancell") : t("common.active");
        const status = data.isCancel === 1 ? t("common.cancelled") : t("common.activated");

        const confirmed = await Swal.fire({
            title: t("scheduling.statusConfirmTitle"),
            text: t("scheduling.statusConfirmText", { action }),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await cancelScheduling(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("common.failedToUpdate"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("scheduling.statusSuccess", { status }), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToUpdate"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
        }
    };

    const handleDelete = async (data: SchedulingPayload) => {
        const confirmed = await Swal.fire({
            title: t("scheduling.deleteConfirmTitle"),
            text: t("scheduling.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteScheduling(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), response.error?.error || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("scheduling.deleteSuccess"), "success");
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
    const columns: ColumnDef<SchedulingPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        // {
        //     accessorKey: "guard.name",
        //     header: t("guard_module.guard_name"),
        // },
        {
            accessorKey: "guard.name",
            header: t("guard_module.guard_name"),
            cell: ({ row }) => {
                const data: any = row.original;
                const guardStatus = data.guard?.isActive; // Get site status from nested site object

                return (
                    <div className="flex flex-col items-start gap-1">
                        <span className="text-sm">{data.guard?.name || data.name}</span>
                        {guardStatus !== 1 && guardStatus !== undefined && (
                            <Badge variant="lightDanger" className="text-xs px-1.5 py-0.5">
                                {t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        // {
        //     accessorKey: "site.name",
        //     header: t("site.site_name"),
        // },
        {
            accessorKey: "site.name",
            header: t("site.site_name"),
            cell: ({ row }) => {
                const data: any = row.original;
                const siteStatus = data.site?.isActive; // Get site status from nested site object

                return (
                    <div className="flex flex-col items-start gap-1">
                        <span className="text-sm">{data.site?.name || data.name}</span>
                        {siteStatus !== 1 && siteStatus !== undefined && (
                            <Badge variant="lightDanger" className="text-xs px-1.5 py-0.5">
                                {t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        // {
        //     accessorKey: "shift.shiftName",
        //     header: t("shifting.shift_name"),
        // },
        {
            accessorKey: "shift.shiftName",
            header: t("shifting.shift_name"),
            cell: ({ row }) => {
                const data: any = row.original;
                const shiftStatus = data.shift?.isActive; // Get site status from nested site object

                return (
                    <div className="flex flex-col items-start gap-1">
                        <span className="text-sm">{data.shift?.shiftName || data.name}</span>
                        {shiftStatus !== 1 && shiftStatus !== undefined && (
                            <Badge variant="lightDanger" className="text-xs px-1.5 py-0.5">
                                {t("common.inactived")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },
        {
            header: t("shifting.shift_time"),
            accessorFn: (row) => `${row.shift?.startTime} - ${row.shift?.endTime}`,
            cell: ({ row }) => {
                const start = row.original.shift?.startTime;
                const end = row.original.shift?.endTime;

                if (!start || !end) return "-";

                const formattedStart = moment(start, "HH:mm").format("hh:mm A");
                const formattedEnd = moment(end, "HH:mm").format("hh:mm A");

                return `${formattedStart} - ${formattedEnd}`;
            },
        },
        {
            accessorKey: "fromDate",
            header: t("scheduling.from_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone);
            },
        },
        {
            accessorKey: "toDate",
            header: t("scheduling.to_date"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone);
            },
        },
        {
            accessorKey: "isCancel",
            header: t("scheduling.is_cancel"),
            cell: ({ row }) => {
                const data: any = row.original;
                const today = moment().format("YYYY-MM-DD");
                const toDate = data.toDate ? moment(data.toDate).format("YYYY-MM-DD") : null;
                const canChangeStatus = toDate && toDate > today;

                const isCompany = adminData?.userType === UserType.COMPANY;
                const isSupervisor = adminData?.userType === UserType.SUPERVISOR;
                const canUpdate = isCompany || (isSupervisor && permissions.includes("scheduling_update"));

                // SITE user: read-only badge
                if (adminData?.userType === UserType.SITES) {
                    return (
                        <Badge variant={data?.isCancel === 1 ? "lightSuccess" : "lightDanger"}>
                            {data?.isCancel === 1 ? t("common.actived") : t("scheduling.cancelled")}
                        </Badge>
                    );
                }

                // COMPANY/SUPERVISOR with permission: interactive badge
                return (
                    <div>
                        {data?.guard?.isDeleted === 0 &&
                            data?.shift?.isDeleted === 0 &&
                            data?.site?.isDeleted === 0 &&
                            canChangeStatus &&
                            canUpdate ? (
                            <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                                <Badge variant={data?.isCancel === 1 ? "lightSuccess" : "lightDanger"}>
                                    {data?.isCancel === 1 ? t("common.actived") : t("scheduling.cancelled")}
                                </Badge>
                            </button>
                        ) : (
                            <Badge variant={data?.isCancel === 1 ? "lightSuccess" : "lightDanger"}>
                                {data?.isCancel === 1 ? t("common.actived") : t("scheduling.cancelled")}
                            </Badge>
                        )}
                    </div>
                );
            },
        },

        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => {
                const data: any = row.original;
                const today = moment().format("YYYY-MM-DD");
                const toDate = data.toDate ? moment(data.toDate).format("YYYY-MM-DD") : null;
                const canEdit = toDate && toDate > today;

                const isCompany = adminData?.userType === UserType.COMPANY;
                const isSupervisor = adminData?.userType === UserType.SUPERVISOR;
                const canUpdate = isCompany || (isSupervisor && permissions.includes("scheduling_update"));
                const canDelete = isCompany || (isSupervisor && permissions.includes("scheduling_delete"));

                const siteStatus = data.site?.isActive;
                const shiftStatus = data.shift?.isActive;
                const guardStatus = data.guard?.isActive;

                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            {/* Always allow view */}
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

                            {/* Edit permission check */}
                            {siteStatus == 1 &&
                                shiftStatus == 1 &&
                                guardStatus == 1 &&
                                data?.guard?.isDeleted === 0 &&
                                data?.shift?.isDeleted === 0 &&
                                data?.site?.isDeleted === 0 &&
                                canEdit &&
                                canUpdate && (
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
                                )}

                            {/* Delete permission check */}
                            {canDelete && (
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
                            )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    const isLoading = adminData?.userType === UserType.SITES ? isFetchingSiteData : isFetching;

    return (
        <>
            <DataTable
                columns={columns}
                // data={listData || []}
                data={adminData?.userType === UserType.SITES ? listSchedulingData || [] : listData || []}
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
                headerDatePicker={
                    <div className="flex w-full flex-nowrap items-center gap-2 overflow-visible">
                        <div className="min-w-0 flex-[1_1_auto]">
                            <div className="relative flex items-center w-[200px] min-w-[200px] max-w-full">
                                <Input
                                    placeholder={t("general_module.search")}
                                    onKeyDown={(ev) => {
                                        if (ev.key === "Enter") {
                                            submitSearch();
                                        }
                                    }}
                                    onChange={(e) => setSearchInputValue(e.target.value)}
                                    type="text"
                                    value={searchInputValue}
                                    className="pe-10 w-full"
                                />
                                <div className="absolute end-0 top-0 h-full flex items-center">
                                    {searchInputValue && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-full px-2 hover:bg-transparent"
                                            onClick={handleClearSearch}
                                        >
                                            <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                                            <span className="sr-only">Clear search</span>
                                        </Button>
                                    )}
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        className="h-full px-3 hover:bg-transparent"
                                        onClick={submitSearch}
                                    >
                                        <Search className="h-4 w-4 text-muted-foreground" />
                                        <span className="sr-only">Search</span>
                                    </Button>
                                </div>
                            </div>
                        </div>
                        <div className="min-w-0 flex-[1_1_auto]">
                            <div className="w-[260px] min-w-[260px] max-w-full">
                                <DatePickerRange
                                    className="!w-full"
                                    noMaxDate={true}
                                    startDate={startDate}
                                    endDate={endDate}
                                    setStartDate={setStartDate}
                                    setEndDate={setEndDate}
                                    timezone={companyTimezone}
                                />
                            </div>
                        </div>
                        <div className="min-w-0 flex-[1_1_auto]">
                            <Select
                                value={filterOption}
                                onValueChange={(value) => {
                                    setFilterOption(value.trim());
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="input-class text-muted w-[150px] min-w-[150px]">
                                    <SelectValue placeholder={t("common.select_status")} />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectItem value=" ">{t("common.all")}</SelectItem>
                                        <SelectItem value="1">{t("common.actived")}</SelectItem>
                                        <SelectItem value="2">{t("scheduling.cancelled")}</SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        </div>

                        {adminData?.userType !== UserType.SITES && (
                            <>
                                {(adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list")) && (
                                    <div className="min-w-0 flex-[1_1_auto]">
                                        <Select
                                            value={siteId}
                                            onValueChange={(value: string) => {
                                                setSiteId(value === "all" ? "" : value);
                                                setCurrentPage(1);
                                            }}
                                        >
                                            <SelectTrigger className="input-class text-muted w-[150px] min-w-[150px]">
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
                                    </div>
                                )}

                                {(adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list")) && (
                                    <div className="min-w-0 flex-[1_1_auto]">
                                        <Select
                                            value={guardId}
                                            onValueChange={(value: string) => {
                                                setGuardId(value === "all" ? "" : value);
                                                setCurrentPage(1);
                                            }}
                                        >
                                            <SelectTrigger className="input-class text-muted w-[150px] min-w-[150px]">
                                                <SelectValue placeholder={t("scheduling.select_guard")} />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectGroup>
                                                    <SelectItem value="all">{t("common.all")}</SelectItem>{" "}
                                                    {guardData?.map((guard: any) => (
                                                        <SelectItem key={guard._id} value={guard._id} className="text-sm">
                                                            {guard.name}
                                                        </SelectItem>
                                                    ))}
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}
                            </>
                        )}
                        {adminData?.userType !== UserType.SITES &&
                            ([UserType.COMPANY].includes(adminData.userType) ||
                                (adminData.userType === UserType.SUPERVISOR && permissions.includes("scheduling_add"))) && (
                                <div className="ms-auto shrink-0">
                                    <Button type="button" onClick={() => setOpenModal(true)}>
                                        <Plus className="mr-2 h-4 w-4" />
                                        {t("scheduling.add_scheduling")}
                                    </Button>
                                </div>
                            )}
                    </div>
                }
            />

            {openModal && <SchedulingModal open={openModal} close={handleModalClose} editData={editData} t={t} />}

            {openViewModal && (
                <SchedulingViewModal open={openViewModal} close={handleViewModalClose} editData={viewData} t={t} />
            )}
        </>
    );
};

export default SchedulingList;
