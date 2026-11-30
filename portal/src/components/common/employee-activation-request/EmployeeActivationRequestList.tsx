"use client";
import { Button } from "@/components/ui/button";
import { Check, EyeIcon, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import {
    approveRejectEmployeeActivationRequestApi,
    EmployeeActivationRequestPayload,
    getEmployeeActivationRequestListApi,
} from "@/actions/employeeActivationRequestAction";
import { sitesList } from "@/actions/siteAction";
import EmployeeActivationRejectModal from "@/modals/EmployeeActivationRejectModal";
import EmployeeActivationViewModal from "@/modals/EmployeeActivationViewModal";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { useParams, useSearchParams } from "next/navigation";
import permissionProvider from "@/context/PermissionProvider";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { TapFriendlyTooltip } from "@/components/common/TapFriendlyTooltip";
import DatePickerRange from "@/components/ui/DatePicker";
import moment from "moment";
import {
    AccountDeleteStatus,
    getAccountDeleteAdminActionTooltip,
    getAccountDeleteCompanyActionTooltip,
    getAccountDeleteSiteActionTooltip,
    isAccountDeleteCompanyVisibleSiteStatus,
} from "@/helpers/accountDeleteRequestStatusHelper";

const EmployeeActivationRequestList = ({
    t,
    lng,
}: {
    t: (key: string, options?: Record<string, string>) => string;
    lng: string;
}) => {
    const tr = (key: string, fallback: string) => {
        const val = t(key);
        return val && val !== key ? val : fallback;
    };

    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [filterSiteStatus, setFilterSiteStatus] = useState<string>("");
    const [filterCompanyStatus, setFilterCompanyStatus] = useState<string>("");
    const [filterAdminStatus, setFilterAdminStatus] = useState<string>("");
    const [filterSiteId, setFilterSiteId] = useState<string>("");
    const [createdStartDate, setCreatedStartDate] = useState<Date | null>(null);
    const [createdEndDate, setCreatedEndDate] = useState<Date | null>(null);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const userType = adminData?.userType;
    const queryClient = useQueryClient();
    const params = useParams() as { webUser?: string };
    const searchParams = useSearchParams();
    const webUser = params?.webUser || "";
    const companyId = resolveCompanyIdForDetailLink(adminData);
    const isAdminActor =
        userType === UserType.ADMIN || userType === UserType.SUB_ADMIN;
    const filterRequesterUserType = searchParams?.get("requesterUserType") || "";
    const requesterUserTypeNum = Number(filterRequesterUserType) || UserType.GUARD;
    const isSiteManagementRequesterList =
        requesterUserTypeNum === UserType.SITE_MANAGEMENT;
    const isSiteSupervisorRequesterList =
        requesterUserTypeNum === UserType.SITE_SUPERVISOR;
    const isCompanyRoleRequesterList =
        requesterUserTypeNum === UserType.COMPANY_ROLE;
    // Site filter only for requester types that have a site (Employees / Site Supervisors).
    const showSiteFilter =
        !isAdminActor &&
        (userType === UserType.COMPANY || userType === UserType.COMPANY_ROLE) &&
        !isCompanyRoleRequesterList &&
        !isSiteManagementRequesterList;
    // SM / SS / Company Role requests skip site supervisor approval — hide that status UI.
    const hideSiteSupervisorStatus = [
        String(UserType.SITE_MANAGEMENT),
        String(UserType.SITE_SUPERVISOR),
        String(UserType.COMPANY_ROLE),
    ].includes(filterRequesterUserType);
    // Site column is redundant/empty for SM, SS, and Company Role lists.
    const hideSiteColumn =
        isAdminActor ||
        isSiteManagementRequesterList ||
        isSiteSupervisorRequesterList ||
        isCompanyRoleRequesterList;

    const invalidateAccountDeleteSidebarCounts = () => {
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries(["todayAttendanceSummary"]);
    };
    const { permissions } = permissionProvider();

    const [openRejectModal, setOpenRejectModal] = useState(false);
    const [rejectData, setRejectData] = useState<EmployeeActivationRequestPayload | null>(null);

    const [openViewModal, setOpenViewModal] = useState(false);
    const [viewData, setViewData] = useState<EmployeeActivationRequestPayload | null>(null);

    const handleSetCreatedStartDate = (date: Date | null) => {
        setCreatedStartDate(date);
        setCurrentPage(1);
    };

    const handleSetCreatedEndDate = (date: Date | null) => {
        setCreatedEndDate(date);
        setCurrentPage(1);
    };

    const { data: siteManagementOptions = [], isLoading: isSiteManagementOptionsLoading } = useQuery(
        useMemo(
            () => ["siteManagementForAccountDeleteRequestFilter", companyId, userType],
            [companyId, userType]
        ),
        async () => {
            const response = await sitesList({ isActive: "1", isPermission: true, page: 1, limit: 500 });
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return Array.isArray(response?.data)
                ? (response.data as { _id: string; name: string }[])
                : [];
        },
        {
            enabled: !!showSiteFilter,
            staleTime: 60_000,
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
                "employee-activation-request-list",
                currentPage,
                limit,
                searchText,
                filterSiteStatus,
                filterCompanyStatus,
                filterAdminStatus,
                filterRequesterUserType,
                filterSiteId,
                createdStartDate,
                createdEndDate,
            ],
            [
                currentPage,
                limit,
                searchText,
                filterSiteStatus,
                filterCompanyStatus,
                filterAdminStatus,
                filterRequesterUserType,
                filterSiteId,
                createdStartDate,
                createdEndDate,
            ]
        ),
        async () => {
            const response = await getEmployeeActivationRequestListApi({
                search: searchText || undefined,
                page: currentPage,
                limit,
                siteStatus:
                    isAdminActor || hideSiteSupervisorStatus
                        ? undefined
                        : filterSiteStatus || undefined,
                companyStatus: isAdminActor ? undefined : filterCompanyStatus || undefined,
                adminStatus: isAdminActor ? filterAdminStatus || undefined : undefined,
                requesterUserType: filterRequesterUserType || undefined,
                siteId: filterSiteId || undefined,
                startDate: createdStartDate ? moment(createdStartDate).format("YYYY-MM-DD") : undefined,
                endDate: createdEndDate ? moment(createdEndDate).format("YYYY-MM-DD") : undefined,
            });
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            return response;
        },
        {
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                if (data?.meta?.total !== undefined) {
                    setTotal(data.meta.total);
                }
                // Keep sidebar Employee/Account Delete badges in sync when SS has approved
                // and company-pending rows are visible (layout query does not remount).
                invalidateAccountDeleteSidebarCounts();
            },
        }
    );

    useEffect(() => {
        setCurrentPage(1);
        if (hideSiteSupervisorStatus) {
            setFilterSiteStatus("");
        }
        if (!showSiteFilter) {
            setFilterSiteId("");
        }
    }, [filterRequesterUserType, hideSiteSupervisorStatus, showSiteFilter]);

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };
    const handlePageChange = (page: number) => setCurrentPage(page);
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const handleRejectClick = (data: EmployeeActivationRequestPayload) => {
        setRejectData(data);
        setOpenRejectModal(true);
    };
    const handleRejectModalClose = () => {
        setOpenRejectModal(false);
        setRejectData(null);
    };

    const handleViewClick = (data: EmployeeActivationRequestPayload) => {
        setViewData(data);
        setOpenViewModal(true);
    };
    const handleViewModalClose = () => {
        setOpenViewModal(false);
        setViewData(null);
    };

    const handleApproveClick = async (data: EmployeeActivationRequestPayload) => {
        const confirmed = await Swal.fire({
            title: t("employee_activation_request.approve_confirm_title"),
            text: t("employee_activation_request.approve_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#10b981",
            cancelButtonColor: "#6b7280",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await approveRejectEmployeeActivationRequestApi({
                        requestId: data._id,
                        status: 2,
                    });
                    if (response?.status === 2) {
                        const apiError =
                            (typeof response?.error === "string" && response.error) ||
                            response?.error?.error ||
                            response?.error?.message;
                        Swal.showValidationMessage(
                            apiError || t("employee_activation_request.approve_failed")
                        );
                        return false;
                    }
                    return true;
                } catch (error: any) {
                    Swal.showValidationMessage(
                        error?.message || t("employee_activation_request.approve_failed")
                    );
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            Swal.fire(t("common.success"), t("employee_activation_request.approve_success"), "success");
            invalidateAccountDeleteSidebarCounts();
            refetch();
        }
    };

    const getStatusVariant = (
        status: number
    ): "lightWarning" | "lightSuccess" | "lightDanger" | "lightPrimary" => {
        if (status === AccountDeleteStatus.APPROVED) return "lightSuccess";
        if (status === AccountDeleteStatus.REJECTED) return "lightDanger";
        if (status === AccountDeleteStatus.ESCALATED) return "lightPrimary";
        return "lightWarning";
    };

    const getStatusLabel = (status: number): string => {
        if (status === AccountDeleteStatus.APPROVED) {
            return t("employee_activation_request.approved");
        }
        if (status === AccountDeleteStatus.REJECTED) {
            return t("employee_activation_request.rejected");
        }
        if (status === AccountDeleteStatus.ESCALATED) {
            return t("employee_activation_request.escalated");
        }
        return t("employee_activation_request.pending");
    };

    const isSite = adminData?.userType === UserType.SITE_MANAGEMENT;
    const isSiteSupervisor = adminData?.userType === UserType.SITE_SUPERVISOR;
    const isCompanyUser = adminData?.userType === UserType.COMPANY;
    const isCompanyRoleUser = adminData?.userType === UserType.COMPANY_ROLE;
    const isCompanyActor = isCompanyUser || isCompanyRoleUser;
    const isAdminUser = adminData?.userType === UserType.ADMIN;
    const isSubAdminUser = adminData?.userType === UserType.SUB_ADMIN;

    // Company → always; company-role → permission (Guard/SM/SS only); SS → site; admin/sub-admin → admin
    const canApproveReject =
        isCompanyUser ||
        isSiteSupervisor ||
        isAdminUser ||
        isSubAdminUser ||
        (isCompanyRoleUser &&
            permissions.includes("account_delete_req_approve_reject"));

    /** Company / site / admin reject note — not the requester's delete reason. */
    const getRejectReason = (record: EmployeeActivationRequestPayload) => {
        if (isAdminActor) {
            const adminReason = String(record.adminRejectReason || "").trim();
            if (adminReason) return adminReason;
        }
        const companyReason = String(record.companyRejectReason || "").trim();
        if (companyReason) return companyReason;
        const siteReason = String(record.siteRejectReason || "").trim();
        if (siteReason) return siteReason;
        const adminReason = String(record.adminRejectReason || "").trim();
        return adminReason || null;
    };

    // Site supervisor: only while site pending (not escalated) and company has not finalized
    // Company: Guard/SM/SS/Company Role after site ready
    // Company Role: Guard/SM/SS only (peer Company Role delete is Company-only)
    // Admin: Company + Sub-admin pending adminStatus
    // Sub-admin: Company pending only (not own / peer Sub-admin)
    const canAct = (record: EmployeeActivationRequestPayload): boolean => {
        const requesterType = Number(record.requesterUserType);
        if (String(record.userId) === String(adminData?._id)) return false;

        if (isSiteSupervisor) {
            return (
                (requesterType === UserType.GUARD || !requesterType) &&
                record.siteStatus === AccountDeleteStatus.PENDING &&
                record.companyStatus === AccountDeleteStatus.PENDING &&
                record.status === AccountDeleteStatus.PENDING
            );
        }
        if (isCompanyActor) {
            if (
                isCompanyRoleUser &&
                requesterType === UserType.COMPANY_ROLE
            ) {
                return false;
            }
            return (
                record.companyStatus === AccountDeleteStatus.PENDING &&
                isAccountDeleteCompanyVisibleSiteStatus(record.siteStatus)
            );
        }
        if (isAdminUser) {
            return (
                record.adminStatus === AccountDeleteStatus.PENDING &&
                record.status === AccountDeleteStatus.PENDING &&
                (requesterType === UserType.COMPANY ||
                    requesterType === UserType.SUB_ADMIN)
            );
        }
        if (isSubAdminUser) {
            return (
                record.adminStatus === AccountDeleteStatus.PENDING &&
                record.status === AccountDeleteStatus.PENDING &&
                requesterType === UserType.COMPANY
            );
        }
        return false;
    };

    const totalPages = total > 0 ? Math.ceil(total / limit) : 1;

    const columns: ColumnDef<EmployeeActivationRequestPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "name",
            header: isSiteManagementRequesterList
                ? t("employee_activation_request.site") || "Site Management"
                : isSiteSupervisorRequesterList
                  ? t("scheduling.supervisor_name") ||
                    t("employee_activation_request.supervisor_name") ||
                    "Supervisor Name"
                  : isCompanyRoleRequesterList
                    ? t("subadmin.supervisor_name") ||
                      t("employee_activation_request.member_name") ||
                      "Member Name"
                    : t("employee_activation_request.employee_name"),
            cell: ({ row }) =>
                isCompanyRoleRequesterList ? (
                    <TableTruncatedCell value={row.original.name} />
                ) : (
                    <EntityDetailLink
                        kind={
                            isSiteManagementRequesterList
                                ? "site"
                                : isSiteSupervisorRequesterList
                                  ? "siteSupervisor"
                                  : "guard"
                        }
                        name={row.original.name}
                        entityId={resolveEntityId(
                            isSiteManagementRequesterList
                                ? row.original.siteManagementId ||
                                      row.original.siteId ||
                                      row.original.userId
                                : row.original.userId
                        )}
                        lng={lng}
                        webUser={webUser}
                        companyId={companyId}
                    />
                ),
        },
        ...(!hideSiteColumn
            ? ([
                  {
                      accessorKey: "siteName",
                      header: t("employee_activation_request.site"),
                      cell: ({ row }: any) => (
                          <EntityDetailLink
                              kind="site"
                              name={row.original.siteName}
                              entityId={resolveEntityId(
                                  row.original.siteManagementId || row.original.siteId
                              )}
                              lng={lng}
                              webUser={webUser}
                              companyId={companyId}
                          />
                      ),
                  },
              ] as ColumnDef<EmployeeActivationRequestPayload>[])
            : []),
        {
            accessorKey: "createdAt",
            header: t("employee_activation_request.requested_on"),
            cell: ({ getValue }) => {
                const val = getValue() as string;
                return val ? formatDateInTimezone(val, companyTimezone, "DD MMM YYYY, hh:mm A") : "-";
            },
        },
        ...(!isAdminActor && !hideSiteSupervisorStatus
            ? ([
                  {
                      accessorKey: "siteStatus",
                      header: t("employee_activation_request.site_status"),
                      cell: ({ row }: any) => {
                          const status = row.original.siteStatus;
                          return (
                              <TapFriendlyTooltip
                                  content={getAccountDeleteSiteActionTooltip(row.original, t)}
                              >
                                  <Badge variant={getStatusVariant(status)}>
                                      {getStatusLabel(status)}
                                  </Badge>
                              </TapFriendlyTooltip>
                          );
                      },
                  },
              ] as ColumnDef<EmployeeActivationRequestPayload>[])
            : []),
        ...(!isSite && !isAdminActor
            ? ([
                  {
                      accessorKey: "companyStatus",
                      header: t("employee_activation_request.company_status"),
                      cell: ({ row }: any) => {
                          const status = row.original.companyStatus as number;
                          return (
                              <TapFriendlyTooltip
                                  content={getAccountDeleteCompanyActionTooltip(row.original, t)}
                              >
                                  <Badge variant={getStatusVariant(status)}>
                                      {getStatusLabel(status)}
                                  </Badge>
                              </TapFriendlyTooltip>
                          );
                      },
                  },
              ] as ColumnDef<EmployeeActivationRequestPayload>[])
            : []),
        ...(isAdminActor
            ? ([
                  {
                      accessorKey: "adminStatus",
                      header:
                          t("employee_activation_request.admin_status") || "Admin status",
                      cell: ({ row }: any) => {
                          const status = (row.original.adminStatus ??
                              AccountDeleteStatus.PENDING) as number;
                          return (
                              <TapFriendlyTooltip
                                  content={getAccountDeleteAdminActionTooltip(row.original, t)}
                              >
                                  <Badge variant={getStatusVariant(status)}>
                                      {getStatusLabel(status)}
                                  </Badge>
                              </TapFriendlyTooltip>
                          );
                      },
                  },
              ] as ColumnDef<EmployeeActivationRequestPayload>[])
            : []),
        {
            id: "reason",
            header: t("employee_activation_request.reject_reason"),
            cell: ({ row }) => {
                const reason = getRejectReason(row.original);
                return (
                    <span className="max-w-[220px] truncate" title={reason || ""}>
                        {reason || "-"}
                    </span>
                );
            },
        },
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => {
                const record = row.original;
                const isPending = canAct(record);

                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightPrimary"
                                        onClick={() => handleViewClick(record)}
                                    >
                                        <EyeIcon size={16} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("general_module.view")}</p>
                                </TooltipContent>
                            </Tooltip>

                            {isPending && canApproveReject && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightSuccess"
                                            onClick={() => handleApproveClick(record)}
                                        >
                                            <Check size={16} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.approved")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            )}

                            {isPending && canApproveReject && (
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightDanger"
                                            onClick={() => handleRejectClick(record)}
                                        >
                                            <X size={16} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.rejected")}</p>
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
                columns={columns}
                data={listData?.data ?? []}
                searchKey="name siteName"
                searchPlaceholder={t("general_module.search")}
                onSearch={handleSearch}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                inlineHeaderFilters
                headerDatePicker={
                    <DatePickerRange
                        className="!px-0 w-full"
                        noMaxDate
                        startDate={createdStartDate}
                        endDate={createdEndDate}
                        setStartDate={handleSetCreatedStartDate}
                        setEndDate={handleSetCreatedEndDate}
                    />
                }
                headerFilters={
                    <div className="flex flex-wrap items-center gap-2">
                        {isAdminActor ? (
                            <Select
                                value={filterAdminStatus}
                                onValueChange={(val) => {
                                    setFilterAdminStatus(val.trim());
                                    setCurrentPage(1);
                                }}
                            >
                                <SelectTrigger className="input-class text-muted w-[200px]">
                                    <SelectValue
                                        placeholder={
                                            t("employee_activation_request.select_admin_status") ||
                                            "Select Admin Status"
                                        }
                                    />
                                </SelectTrigger>
                                <SelectContent showSearch={false}>
                                    <SelectGroup>
                                        <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                                        <SelectItem value={String(AccountDeleteStatus.PENDING)}>
                                            {t("employee_activation_request.pending")}
                                        </SelectItem>
                                        <SelectItem value={String(AccountDeleteStatus.APPROVED)}>
                                            {t("employee_activation_request.approved")}
                                        </SelectItem>
                                        <SelectItem value={String(AccountDeleteStatus.REJECTED)}>
                                            {t("employee_activation_request.rejected")}
                                        </SelectItem>
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        ) : (
                            <>
                        {!hideSiteSupervisorStatus && (
                        <Select
                            value={filterSiteStatus}
                            onValueChange={(val) => {
                                setFilterSiteStatus(val.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[230px]">
                                <SelectValue
                                    placeholder={tr(
                                        "employee_activation_request.select_site_status",
                                        tr("leave.filter_site_supervisor_status", "Select Site Supervisor Status")
                                    )}
                                />
                            </SelectTrigger>
                            <SelectContent showSearch={false}>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                                    {!showSiteFilter && (
                                        <SelectItem value={String(AccountDeleteStatus.PENDING)}>
                                            {t("employee_activation_request.pending")}
                                        </SelectItem>
                                    )}
                                    <SelectItem value={String(AccountDeleteStatus.APPROVED)}>
                                        {t("employee_activation_request.approved")}
                                    </SelectItem>
                                    {!showSiteFilter && (
                                        <SelectItem value={String(AccountDeleteStatus.REJECTED)}>
                                            {t("employee_activation_request.rejected")}
                                        </SelectItem>
                                    )}
                                    <SelectItem value={String(AccountDeleteStatus.ESCALATED)}>
                                        {t("employee_activation_request.escalated")}
                                    </SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        )}

                        <Select
                            value={filterCompanyStatus}
                            onValueChange={(val) => {
                                setFilterCompanyStatus(val.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[200px]">
                                <SelectValue
                                    placeholder={tr(
                                        "employee_activation_request.select_company_status",
                                        "Select Company Status"
                                    )}
                                />
                            </SelectTrigger>
                            <SelectContent showSearch={false}>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                                    <SelectItem value={String(AccountDeleteStatus.PENDING)}>
                                        {t("employee_activation_request.pending")}
                                    </SelectItem>
                                    <SelectItem value={String(AccountDeleteStatus.APPROVED)}>
                                        {t("employee_activation_request.approved")}
                                    </SelectItem>
                                    <SelectItem value={String(AccountDeleteStatus.REJECTED)}>
                                        {t("employee_activation_request.rejected")}
                                    </SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                            </>
                        )}

                        {showSiteFilter && (
                            <Select
                                value={filterSiteId}
                                onValueChange={(val) => {
                                    setFilterSiteId(val === " " ? "" : val);
                                    setCurrentPage(1);
                                }}
                                disabled={isSiteManagementOptionsLoading}
                            >
                                <SelectTrigger className="input-class text-muted w-[220px] min-w-[200px]">
                                    <SelectValue
                                        placeholder={tr(
                                            "site.select_site",
                                            tr("site.site_management", "Select Site Management")
                                        )}
                                    />
                                </SelectTrigger>
                                <SelectContent
                                    showSearch={true}
                                    searchPlaceholder={tr(
                                        "site.search_site",
                                        tr("site.site_management", "Search Site Management...")
                                    )}
                                >
                                    <SelectGroup>
                                        <SelectItem value=" ">{t("common.all") || "All"}</SelectItem>
                                        {(siteManagementOptions || []).map((site) => (
                                            <SelectItem key={site._id} value={site._id}>
                                                {site.name}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        )}
                    </div>
                }
            />

            {openRejectModal && (
                <EmployeeActivationRejectModal
                    open={openRejectModal}
                    close={handleRejectModalClose}
                    editData={rejectData}
                    t={t}
                />
            )}

            {openViewModal && (
                <EmployeeActivationViewModal
                    open={openViewModal}
                    close={handleViewModalClose}
                    viewData={viewData}
                    t={t}
                />
            )}
        </>
    );
};

export default EmployeeActivationRequestList;
