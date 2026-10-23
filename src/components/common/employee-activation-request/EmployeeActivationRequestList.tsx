"use client";
import { Button } from "@/components/ui/button";
import { Check, EyeIcon, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import Swal from "sweetalert2";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import {
    approveRejectEmployeeActivationRequestApi,
    EmployeeActivationRequestPayload,
    getEmployeeActivationRequestListApi,
} from "@/actions/employeeActivationRequestAction";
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
import { useParams } from "next/navigation";
import permissionProvider from "@/context/PermissionProvider";
import { SIDEBAR_PENDING_COUNTS_QUERY_KEY } from "@/hooks/useSidebarPendingCounts";
import { TapFriendlyTooltip } from "@/components/common/TapFriendlyTooltip";
import {
    getAccountDeleteCompanyActionTooltip,
    getAccountDeleteSiteActionTooltip,
} from "@/helpers/accountDeleteRequestStatusHelper";

const EmployeeActivationRequestList = ({
    t,
    lng,
}: {
    t: (key: string, options?: Record<string, string>) => string;
    lng: string;
}) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const queryClient = useQueryClient();
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const companyId = resolveCompanyIdForDetailLink(adminData);

    const invalidateAccountDeleteSidebarCounts = () => {
        queryClient.invalidateQueries([SIDEBAR_PENDING_COUNTS_QUERY_KEY]);
        queryClient.invalidateQueries(["todayAttendanceSummary"]);
    };
    const { permissions } = permissionProvider();

    const [openRejectModal, setOpenRejectModal] = useState(false);
    const [rejectData, setRejectData] = useState<EmployeeActivationRequestPayload | null>(null);

    const [openViewModal, setOpenViewModal] = useState(false);
    const [viewData, setViewData] = useState<EmployeeActivationRequestPayload | null>(null);

    const {
        data: listData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["employee-activation-request-list", currentPage, limit, searchText],
            [currentPage, limit, searchText]
        ),
        async () => {
            const response = await getEmployeeActivationRequestListApi({
                search: searchText,
                page: currentPage,
                limit,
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

    const getStatusVariant = (status: number): "lightWarning" | "lightSuccess" | "lightDanger" => {
        if (status === 2) return "lightSuccess";
        if (status === 3) return "lightDanger";
        return "lightWarning";
    };

    const getStatusLabel = (status: number): string => {
        if (status === 2) return t("employee_activation_request.approved");
        if (status === 3) return t("employee_activation_request.rejected");
        return t("employee_activation_request.pending");
    };

    const isSite = adminData?.userType === UserType.SITE_MANAGEMENT;
    const isSiteSupervisor = adminData?.userType === UserType.SITE_SUPERVISOR;

    // COMPANY → always; company-role → permission; site supervisor → site action; site management → view-only
    const canApproveReject =
        adminData?.userType === UserType.COMPANY ||
        isSiteSupervisor ||
        (adminData?.userType === UserType.COMPANY_ROLE &&
            permissions.includes("account_delete_req_approve_reject"));

    const getAccountDeleteReason = (record: EmployeeActivationRequestPayload) => {
        const value = record.accountDeleteReason  || "";
        return value.trim() ? value : null;
    };

    // Site supervisor: only while site pending and company has not finalized
    // Company: while companyStatus is still pending
    const canAct = (record: EmployeeActivationRequestPayload): boolean => {
        if (isSiteSupervisor) {
            return record.siteStatus === 1 && record.companyStatus === 1;
        }
        return record.companyStatus === 1;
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
            header: t("employee_activation_request.employee_name"),
            cell: ({ row }) => (
                <EntityDetailLink
                    kind="guard"
                    name={row.original.name}
                    entityId={resolveEntityId(row.original.userId)}
                    lng={lng}
                    webUser={webUser}
                    companyId={companyId}
                />
            ),
        },
        {
            accessorKey: "siteName",
            header: t("employee_activation_request.site"),
            cell: ({ row }) => (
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
        {
            accessorKey: "createdAt",
            header: t("employee_activation_request.requested_on"),
            cell: ({ getValue }) => {
                const val = getValue() as string;
                return val ? formatDateInTimezone(val, companyTimezone, "DD MMM YYYY, hh:mm A") : "-";
            },
        },
        {
            accessorKey: "siteStatus",
            header: t("employee_activation_request.site_status"),
            cell: ({ row }) => {
                const status = row.original.siteStatus;
                return (
                    <TapFriendlyTooltip content={getAccountDeleteSiteActionTooltip(row.original, t)}>
                        <Badge variant={getStatusVariant(status)}>{getStatusLabel(status)}</Badge>
                    </TapFriendlyTooltip>
                );
            },
        },
        ...(!isSite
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
        {
            id: "reason",
            header: t("employee_activation_request.reject_reason"),
            cell: ({ row }) => {
                const reason = getAccountDeleteReason(row.original);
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
