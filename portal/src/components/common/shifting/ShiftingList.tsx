"use client";
import { Button } from "@/components/ui/button";
import { Edit, Loader, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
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
import { handleApiError } from "@/lib/validation";
import { toast } from "react-toastify";
import { deleteShifting, shiftingList, updateShiftingStatus } from "@/actions/shiftingAction";
import ShiftingModal from "@/modals/ShiftingModal";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import moment from "moment";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { sitesList } from "@/actions/siteAction";
import { useParams } from "next/navigation";

interface Shift {
    _id: string;
    site?: {
        _id?: string;
        name: string;
        isDeleted: number;
        isActive?: number;
    };
    siteId?: string;
    companyId?: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    isActive: number;
}
interface Site {
    _id: string;
    name: string;
}
interface ShiftingData {
    _id: string;
    site?: Site;
    siteId?: string;
    shiftName: string;
    startTime: string;
    endTime: string;
    description?: string;
}

const ShiftList = ({ t, lng }: { t: TranslationFunction; lng: string }) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [isAddBtnLoading, setIsAddBtnLoading] = useState(false);
    const [editData, setEditData] = useState<ShiftingData | null>(null);
    const [filterOption, setFilterOption] = useState("");
    const [siteId, setSiteId] = useState<string>("");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const { data: siteData } = useQuery(
        useMemo(() => ["shiftingSiteList"], []),
        async () => {
            const response = await sitesList({});
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled:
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
            () => ["shift-list", currentPage, limit, searchText, filterOption, siteId],
            [currentPage, limit, searchText, filterOption, siteId]
        ),
        async () => {
            const response = await shiftingList({
                search: searchText,
                page: currentPage,
                limit: limit,
                isActive: filterOption,
                siteId: siteId || undefined,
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

    const handleEditData = (data: any) => {
        setEditData(data);
        setOpenModal(true);
    };

    /** Block Add Shift until at least one Site Management exists. */
    const handleAddShift = async () => {
        setIsAddBtnLoading(true);
        try {
            const siteRes = await sitesList({
                page: 1,
                limit: 500,
                isActive: "1",
                isPermission: true,
            });

            if (siteRes?.status === 2) {
                toast.error(
                    (typeof siteRes?.error === "string" && siteRes.error) ||
                        siteRes?.error?.error ||
                        t("shifting.prerequisites_missing_site")
                );
                return;
            }

            const sites = ((siteRes?.data ?? []) as { isActive?: number }[]).filter(
                (item) => item.isActive !== 0
            );

            if (sites.length === 0) {
                await Swal.fire({
                    title: t("shifting.prerequisites_missing_title"),
                    icon: "warning",
                    html: `<ul style="text-align:left;margin:0;padding-left:1.25rem;"><li>${t(
                        "shifting.prerequisites_missing_site"
                    )}</li></ul>`,
                });
                return;
            }

            setEditData(null);
            setOpenModal(true);
        } catch (error: unknown) {
            const message =
                error instanceof Error ? error.message : t("cms.something_went_wrong");
            Swal.fire(t("common.error"), message, "error");
        } finally {
            setIsAddBtnLoading(false);
        }
    };

    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
        setEditData(null);
    };

    const handleChangeStatus = async (data: Shift) => {
        const action = data.isActive === 1 ? t("common.inactive") : t("common.active");
        const status = data.isActive === 1 ? t("common.inactivated") : t("common.activated");

        const confirmed = await Swal.fire({
            title: t("shifting.statusConfirmTitle"),
            text: t("shifting.statusConfirmText", { action }),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateShiftingStatus(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToUpdate"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("shifting.statusSuccess", { status }), "success");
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

    const handleDelete = async (data: Shift) => {
        const confirmed = await Swal.fire({
            title: t("shifting.deleteConfirmTitle"),
            text: t("shifting.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteShifting(data?._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                        return false;
                    } else {
                        Swal.fire(t("common.success"), t("shifting.deleteSuccess", { shiftName: data.shiftName }), "success");
                        refetch();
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

    const isSiteLogin = adminData?.userType === UserType.SITE_MANAGEMENT;

    // Define base columns
    const columns: ColumnDef<Shift>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        ...(!isSiteLogin
            ? [
                  {
                      accessorKey: "name",
                      header: t("site.site_management") || t("site.site_name"),
                      cell: ({ row }) => {
                          const data: any = row.original;
                          const siteStatus = data.site?.isActive;
                          const siteName = data.site?.name || data.name;
                          const siteDetailId = data.site?._id || data.siteId;
                          const companyId =
                              data.companyId ||
                              adminData?.companyId ||
                              (adminData?.userType === UserType.COMPANY
                                  ? adminData?._id
                                  : undefined);
                          const siteDetailHref = siteDetailId
                              ? `/${lng}/${webUser}/site/view?id=${siteDetailId}${
                                    companyId ? `&companyId=${companyId}` : ""
                                }`
                              : null;

                          return (
                              <div className="flex min-w-0 flex-col items-start gap-1">
                                  {siteDetailHref && siteName ? (
                                      <a
                                          href={siteDetailHref}
                                          data-table-truncate="true"
                                          className="block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none"
                                          title={siteName}
                                      >
                                          {siteName}
                                      </a>
                                  ) : (
                                      <TableTruncatedCell value={siteName} className="text-sm" />
                                  )}
                                  {siteStatus !== 1 && siteStatus !== undefined && (
                                      <Badge
                                          variant="lightDanger"
                                          className="text-xs px-1.5 py-0.5"
                                      >
                                          {t("common.inactived")}
                                      </Badge>
                                  )}
                              </div>
                          );
                      },
                  } as ColumnDef<Shift>,
              ]
            : []),
        {
            accessorKey: "shiftName",
            header: t("shifting.shift_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.shiftName} className="text-sm" />,
        },
        {
            accessorKey: "startTime",
            header: t("shifting.start_time"),
            cell: ({ getValue }) => {
                const value = getValue();
                return value ? moment(value, "HH:mm").format("hh:mm A") : "-";
            },
        },
        {
            accessorKey: "endTime",
            header: t("shifting.end_time"),
            cell: ({ getValue }) => {
                const value = getValue();
                return value ? moment(value, "HH:mm").format("hh:mm A") : "-";
            },
        },
        {
            accessorKey: "isActive",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;

                const isSiteUser = adminData?.userType === UserType.SITE_MANAGEMENT;

                const canUpdateStatus =
                    (row?.original?.site?.isDeleted === 0 && [UserType.COMPANY].includes(adminData.userType)) ||
                    (adminData.userType === UserType.COMPANY_ROLE && permissions.includes("shifting_update"));

                const statusBadge = (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );

                if (isSiteUser || !canUpdateStatus) {
                    return statusBadge;
                }

                return (
                    <button onClick={() => handleChangeStatus(data)} className="btn btn-link">
                        {statusBadge}
                    </button>
                );
            },
        },
    ];
    // Actions column
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("shifting_update") || permissions.includes("shifting_delete"));
    {
        (isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    const data: any = row.original;
                    const siteStatus = data.site?.isActive;
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {siteStatus == 1 &&
                                    ((row?.original?.site?.isDeleted === 0 && [UserType.COMPANY].includes(adminData.userType)) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("shifting_update"))) && (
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

                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("shifting_delete"))) && (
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

    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={listData || []}
                searchKey="shiftName site.name"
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
                headerFilters={
                    <div className="flex flex-wrap gap-2">
                        <Select
                            value={filterOption}
                            onValueChange={(value) => {
                                setFilterOption(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[150px]">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="1">{t("common.actived")}</SelectItem>
                                    <SelectItem value="2">{t("common.inactived")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {adminData?.userType !== UserType.SITE_MANAGEMENT &&
                            (adminData?.userType !== UserType.COMPANY_ROLE || permissions.includes("site_list")) && (
                                <Select
                                    value={siteId}
                                    onValueChange={(value: string) => {
                                        setSiteId(value === "all" ? "" : value);
                                        setCurrentPage(1);
                                    }}
                                >
                                    <SelectTrigger
                                        className="input-class text-muted w-[210px] shrink-0"
                                        title={t("shifting.select_site")}
                                    >
                                        <SelectValue placeholder={t("shifting.select_site")} />
                                    </SelectTrigger>
                                    <SelectContent showSearch={true} searchPlaceholder={t("shifting.search_site")}
                                    >
                                        <SelectGroup>
                                            <SelectItem value="all">{t("attendance.all_sites") || "All"}</SelectItem>
                                            {siteData?.map((site: any) => (
                                                <SelectItem key={site._id} value={site._id} className="text-sm">
                                                    {site.name}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            )}
                    </div>
                }
                headerActions={
                    adminData?.userType !== UserType.SITE_MANAGEMENT &&
                        ([UserType.COMPANY].includes(adminData.userType) ||
                            (adminData.userType === UserType.COMPANY_ROLE && permissions.includes("shifting_add"))) ? (
                        <Button
                            type="button"
                            onClick={handleAddShift}
                            disabled={isAddBtnLoading}
                        >
                            {isAddBtnLoading ? (
                                <Loader className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <Plus className="mr-2 h-4 w-4" />
                            )}
                            {t("shifting.add_shift")}
                        </Button>
                    ) : null
                }
            />

            {openModal && <ShiftingModal open={openModal} close={handleModalClose} editData={editData} t={t} lng={lng} />}
        </>
    );
};

export default ShiftList;
