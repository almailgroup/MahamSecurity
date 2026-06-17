"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit, EyeIcon, MessageSquareText, Plus, Trash2 } from "lucide-react";
import Swal from "sweetalert2";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { DataTable } from "../tables/DataTable";
import Loading from "../loader";
import { GuardSearchSelect } from "@/components/common/guard/GuardSearchSelect";
import { deleteIncidentReportApi, listIncidentReportsApi } from "@/actions/incidentReportAction";
import type { IncidentReportListPayload, IncidentReportPayload } from "@/actions/incidentReportTypes";
import { getGuardList, getProfile } from "@/actions/authAction";
import { getOneSite } from "@/actions/siteAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { handleApiError } from "@/lib/validation";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { toast } from "react-toastify";
import IncidentReportModal from "./IncidentReportModal";
import IncidentReportResponseModal from "./IncidentReportResponseModal";
import IncidentReportViewResponseModal from "./IncidentReportViewResponseModal";
import {
    getIncidentReportStatusInfo,
    hasIncidentReportResponse,
    isIncidentReportClosedByCompany,
} from "./incidentReportStatus";
import { resolveIncidentReportAddressText, resolveSiteCompanyId, resolveSiteCompanyName } from "./incidentReportAddress";

interface IncidentReportListProps {
    t: (key: string) => string;
    lng: string;
}

const resolveListContextId = (adminData: any) => {
    const userType = adminData?.userType;

    if (userType === UserType.SITES) {
        return {
            isSiteContext: true,
            contextId: adminData?._id || adminData?.id || "",
        };
    }

    if (userType === UserType.SUPERVISOR) {
        return {
            isSiteContext: false,
            contextId:
                adminData?.companyId ||
                adminData?.company?._id ||
                adminData?._id ||
                adminData?.id ||
                "",
        };
    }

    return {
        isSiteContext: false,
        contextId: adminData?._id || adminData?.id || "",
    };
};

const buildListRequestParams = ({
    isSiteContext,
    contextId,
    currentPage,
    limit,
    searchText,
    guardId,
}: {
    isSiteContext: boolean;
    contextId: string;
    currentPage: number;
    limit: number;
    searchText: string;
    guardId: string;
}): IncidentReportListPayload => {
    const params: IncidentReportListPayload = {
        page: currentPage,
        limit,
        search: searchText,
    };

    if (guardId) {
        params.guardId = guardId;
    }

    if (isSiteContext) {
        params.siteId = contextId;
    } else {
        params.companyId = contextId;
    }

    return params;
};

const handleIncidentReportApiError = (response: any, t: (key: string) => string) => {
    if (response?.errorCode === 406) {
        toast.error(t("incident_report.load_failed"));
        return;
    }

    handleApiError(response);
};

const IncidentReportList = ({ t, lng }: IncidentReportListProps) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [guardId, setGuardId] = useState("");
    const [openResponseModal, setOpenResponseModal] = useState(false);
    const [openViewResponseModal, setOpenViewResponseModal] = useState(false);
    const [openReportModal, setOpenReportModal] = useState(false);
    const [selectedReport, setSelectedReport] = useState<IncidentReportPayload | null>(null);
    const [viewReport, setViewReport] = useState<IncidentReportPayload | null>(null);
    const [editReport, setEditReport] = useState<IncidentReportPayload | null>(null);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const isSiteUser = adminData?.userType === UserType.SITES;
    const { isSiteContext, contextId } = resolveListContextId(adminData);
    const siteId = isSiteUser ? contextId : adminData?.siteId || adminData?.site?._id || "";

    const { data: siteDetails, isFetching: isSiteDetailsFetching } = useQuery(
        useMemo(() => ["site-details-for-incident-reports", siteId], [siteId]),
        async () => {
            const response = await getOneSite(siteId);
            if (response?.status === 2) {
                handleIncidentReportApiError(response, t);
            }
            return response?.data;
        },
        {
            enabled: isSiteUser && !!siteId,
            refetchOnWindowFocus: false,
        }
    );

    const { data: profileData, isFetching: isProfileFetching } = useQuery(
        useMemo(() => ["profile-for-incident-reports"], []),
        async () => {
            const response = await getProfile();
            if (response?.status === 2) {
                handleIncidentReportApiError(response, t);
            }
            return response?.data;
        },
        {
            enabled: isSiteUser,
            refetchOnWindowFocus: false,
        }
    );

    const companyId = resolveSiteCompanyId(adminData, siteDetails, editReport, profileData);
    const companyName = resolveSiteCompanyName(adminData, siteDetails, profileData);
    const userId = adminData?._id || adminData?.id || "";
    const isCompanyContextLoading = isSiteUser && (isSiteDetailsFetching || isProfileFetching) && !companyId;

    const { data: guardData, isFetching: isGuardListFetching } = useQuery(
        useMemo(() => ["guard-list-for-incident-reports", isSiteContext, contextId], [isSiteContext, contextId]),
        async () => {
            const response = await getGuardList(
                isSiteContext ? { siteId: contextId } : {}
            );
            if (response?.status === 2) {
                handleIncidentReportApiError(response, t);
            }
            return response?.data;
        },
        {
            enabled:
                !!contextId &&
                (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list")),
            refetchOnWindowFocus: false,
        }
    );

    const listRequestParams = useMemo(
        () =>
            buildListRequestParams({
                isSiteContext,
                contextId,
                currentPage,
                limit,
                searchText,
                guardId,
            }),
        [isSiteContext, contextId, currentPage, limit, searchText, guardId]
    );

    const {
        data: listData,
        isFetching,
        isError,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                "incident-reports-list",
                isSiteContext,
                contextId,
                currentPage,
                limit,
                searchText,
                guardId,
            ],
            [isSiteContext, contextId, currentPage, limit, searchText, guardId]
        ),
        async () => {
            const response = await listIncidentReportsApi(listRequestParams);

            if (response?.status === 2) {
                handleIncidentReportApiError(response, t);
            }

            setTotal(response?.meta?.total || 0);
            return response?.data || [];
        },
        {
            enabled: !!contextId,
            refetchOnWindowFocus: false,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const handleOpenResponse = (report: IncidentReportPayload) => {
        setSelectedReport(report);
        setOpenResponseModal(true);
    };

    const handleCloseResponse = () => {
        setOpenResponseModal(false);
        setSelectedReport(null);
    };

    const handleOpenViewResponse = (report: IncidentReportPayload) => {
        setViewReport(report);
        setOpenViewResponseModal(true);
    };

    const handleCloseViewResponse = () => {
        setOpenViewResponseModal(false);
        setViewReport(null);
    };

    const handleOpenReportModal = () => {
        setEditReport(null);
        setOpenReportModal(true);
    };

    const handleEditReport = (report: IncidentReportPayload) => {
        setEditReport(report);
        setOpenReportModal(true);
    };

    const handleCloseReportModal = () => {
        setOpenReportModal(false);
        setEditReport(null);
    };

    const handleDeleteReport = async (report: IncidentReportPayload) => {
        const confirmed = await Swal.fire({
            title: t("incident_report.delete_confirm_title"),
            text: t("incident_report.delete_confirm_text"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteIncidentReportApi({
                        incidentReportId: report._id,
                    });
                    if (response.status === 2) {
                        Swal.fire(
                            t("common.error"),
                            response.error?.error || t("common.failedToDelete"),
                            "error"
                        );
                        return false;
                    }

                    Swal.fire(t("common.success"), t("incident_report.delete_success"), "success");
                    return true;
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

    const columns: ColumnDef<IncidentReportPayload>[] = isSiteUser
        ? [
              {
                  accessorKey: "id",
                  header: t("general_module.id"),
                  cell: ({ row }) => (
                      <div>
                          {convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}
                      </div>
                  ),
              },
              {
                  accessorKey: "company",
                  header: t("incident_report.company_information"),
                  cell: ({ row }) => {
                      const name = row.original.company?.name || "-";
                      const id =
                          row.original.company?._id ||
                          row.original.companyId ||
                          row.original.company?.companyId ||
                          "-";
                      return (
                          <div>
                              <div>{name}</div>
                              <div className="text-xs text-muted-foreground">{id}</div>
                          </div>
                      );
                  },
              },
              {
                  accessorKey: "guard",
                  header: t("incident_report.guard_information"),
                  cell: ({ row }) => {
                      const name = row.original.guard?.name || row.original.user?.name || "-";
                      const id =
                          row.original.guard?._id || row.original.guardId || row.original.user?._id || "-";
                      return (
                          <div>
                              <div>{name}</div>
                              <div className="text-xs text-muted-foreground">{id}</div>
                          </div>
                      );
                  },
              },
              {
                  accessorKey: "subject",
                  header: t("ticket.subject"),
                  cell: ({ row }) => {
                      const value = row.original.subject || row.original.title || "-";
                      const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                      return <div title={value}>{truncated}</div>;
                  },
              },
              {
                  accessorKey: "description",
                  header: t("shifting.description"),
                  cell: ({ row }) => {
                      const value = row.original.description || "-";
                      const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                      return <div title={value}>{truncated}</div>;
                  },
              },
              {
                  accessorKey: "address",
                  header: t("site.full_address"),
                  cell: ({ row }) => {
                      const value = resolveIncidentReportAddressText(row.original.address, "-");
                      const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                      return <div title={value}>{truncated}</div>;
                  },
              },
              {
                  accessorKey: "createdAt",
                  header: t("ticket.created_at"),
                  cell: ({ row }) => {
                      const value = row.original.createdAt;
                      return value
                          ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A")
                          : "-";
                  },
              },
              {
                  accessorKey: "status",
                  header: t("general_module.status"),
                  cell: ({ row }) => {
                      const statusInfo = getIncidentReportStatusInfo(row.original.status, t);
                      return <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>;
                  },
              },
              {
                  id: "actions",
                  header: t("general_module.action"),
                  cell: ({ row }) => {
                      const responseData = row.original.siteResponse;
                      const hasResponse = hasIncidentReportResponse(responseData);
                      const isClosedByCompany = isIncidentReportClosedByCompany(row.original);

                      return (
                          <TooltipProvider>
                              <div className="flex items-center gap-2">
                                  <Tooltip>
                                      <TooltipTrigger asChild>
                                          <Button
                                              size="icon-sm"
                                              variant="lightSecondary"
                                              onClick={() => handleOpenViewResponse(row.original)}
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
                                              onClick={() => handleEditReport(row.original)}
                                          >
                                              <Edit size={20} />
                                          </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                          <p>{t("incident_report.edit_report")}</p>
                                      </TooltipContent>
                                  </Tooltip>
                                  <Tooltip>
                                      <TooltipTrigger asChild>
                                          <Button
                                              size="icon-sm"
                                              variant="lightDanger"
                                              onClick={() => handleDeleteReport(row.original)}
                                          >
                                              <Trash2 size={20} />
                                          </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                          <p>{t("general_module.delete")}</p>
                                      </TooltipContent>
                                  </Tooltip>
                                  {!isClosedByCompany && (
                                      <Tooltip>
                                          <TooltipTrigger asChild>
                                              <Button
                                                  size="sm"
                                                  variant="lightPrimary"
                                                  onClick={() => handleOpenResponse(row.original)}
                                              >
                                                  <MessageSquareText className="w-4 h-4" />
                                                  <span className="ml-1 hidden sm:inline">
                                                      {hasResponse
                                                          ? t("incident_report.edit_response")
                                                          : t("incident_report.add_response")}
                                                  </span>
                                              </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                              {hasResponse
                                                  ? t("incident_report.edit_response")
                                                  : t("incident_report.add_response")}
                                          </TooltipContent>
                                      </Tooltip>
                                  )}
                              </div>
                          </TooltipProvider>
                      );
                  },
              },
          ]
        : [
              {
                  accessorKey: "id",
                  header: t("general_module.id"),
                  cell: ({ row }) => (
                      <div>
                          {convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}
                      </div>
                  ),
              },
              {
                  accessorKey: "site.name",
                  header: t("site.site_name"),
                  cell: ({ row }) => <div>{row.original.site?.name || "-"}</div>,
              },
              {
                  accessorKey: "guard.name",
                  header: t("guard_module.guard_name"),
                  cell: ({ row }) => (
                      <div>{row.original.guard?.name || row.original.user?.name || "-"}</div>
                  ),
              },
              {
                  accessorKey: "title",
                  header: t("incident_report.title"),
                  cell: ({ row }) => {
                      const value = row.original.title || row.original.subject || "-";
                      const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                      return <div title={value}>{truncated}</div>;
                  },
              },
              {
                  accessorKey: "description",
                  header: t("shifting.description"),
                  cell: ({ row }) => {
                      const value = row.original.description || "-";
                      const truncated = value.length > 30 ? `${value.slice(0, 30)}...` : value;
                      return <div title={value}>{truncated}</div>;
                  },
              },
              {
                  accessorKey: "createdAt",
                  header: t("ticket.created_at"),
                  cell: ({ row }) => {
                      const value = row.original.createdAt;
                      return value
                          ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A")
                          : "-";
                  },
              },
              {
                  accessorKey: "status",
                  header: t("general_module.status"),
                  cell: ({ row }) => {
                      const statusInfo = getIncidentReportStatusInfo(row.original.status, t);
                      return <Badge variant={statusInfo.variants as any}>{statusInfo.label}</Badge>;
                  },
              },
              {
                  id: "actions",
                  header: t("general_module.action"),
                  cell: ({ row }) => {
                      const responseData = row.original.companyResponse;
                      const hasResponse = hasIncidentReportResponse(responseData);
                      const isClosedByCompany = isIncidentReportClosedByCompany(row.original);

                      return (
                          <TooltipProvider>
                              <div className="flex items-center gap-2">
                                  <Tooltip>
                                      <TooltipTrigger asChild>
                                          <Button
                                              size="icon-sm"
                                              variant="lightSecondary"
                                              onClick={() => handleOpenViewResponse(row.original)}
                                          >
                                              <EyeIcon size={20} />
                                          </Button>
                                      </TooltipTrigger>
                                      <TooltipContent>
                                          <p>{t("general_module.view")}</p>
                                      </TooltipContent>
                                  </Tooltip>
                                  {!isClosedByCompany && (
                                      <Tooltip>
                                          <TooltipTrigger asChild>
                                              <Button
                                                  size="sm"
                                                  variant="lightPrimary"
                                                  onClick={() => handleOpenResponse(row.original)}
                                              >
                                                  <MessageSquareText className="w-4 h-4" />
                                                  <span className="ml-1 hidden sm:inline">
                                                      {hasResponse
                                                          ? t("incident_report.edit_response")
                                                          : t("incident_report.add_response")}
                                                  </span>
                                              </Button>
                                          </TooltipTrigger>
                                          <TooltipContent>
                                              {hasResponse
                                                  ? t("incident_report.edit_response")
                                                  : t("incident_report.add_response")}
                                          </TooltipContent>
                                      </Tooltip>
                                  )}
                              </div>
                          </TooltipProvider>
                      );
                  },
              },
          ];

    const showGuardFilter =
        adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list");

    if (!contextId) {
        return (
            <div className="flex items-center justify-center min-h-[300px] text-muted-foreground">
                {t("incident_report.missing_context")}
            </div>
        );
    }

    return (
        <>
            {isFetching && !listData ? (
                <Loading />
            ) : (
                <DataTable
                    columns={columns}
                    data={listData || []}
                    searchKey="title description"
                    searchPlaceholder={t("incident_report.search_placeholder")}
                    onSearch={handleSearch}
                    totalCount={total}
                    currentPage={currentPage}
                    limit={limit}
                    totalPages={Math.ceil(total / limit) || 1}
                    onPageChange={handlePageChange}
                    handleLimitChange={handleLimitChange}
                    showCheckbox={false}
                    showPagination
                    isLoading={isFetching}
                    loadingComponent={<Loading />}
                    emptyState={
                        <div className="py-10 text-center text-muted-foreground">
                            {isError ? t("incident_report.load_failed") : t("incident_report.no_reports_found")}
                        </div>
                    }
                    headerFilters={
                        showGuardFilter ? (
                            <GuardSearchSelect
                                guards={guardData || []}
                                value={guardId || "all"}
                                onChange={(value: string) => {
                                    setGuardId(value === "all" ? "" : value);
                                    setCurrentPage(1);
                                }}
                                placeholder={t("scheduling.select_guard")}
                                searchPlaceholder={t("guard_module.search_site_here")}
                                noResultsText={t("general_module.no_guards_found")}
                                extraOption={{ _id: "all", name: t("common.all") }}
                                clearSentinelId="all"
                                triggerClassName="input-class text-muted w-[160px] h-10 text-sm"
                            />
                        ) : undefined
                    }
                    headerActions={
                        isSiteUser ? (
                            <Button type="button" onClick={handleOpenReportModal}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t("incident_report.add_report")}
                            </Button>
                        ) : undefined
                    }
                />
            )}

            <IncidentReportResponseModal
                open={openResponseModal}
                close={handleCloseResponse}
                report={selectedReport}
                t={t}
                isSiteContext={isSiteContext}
                onSuccess={() => refetch()}
            />

            <IncidentReportViewResponseModal
                open={openViewResponseModal}
                close={handleCloseViewResponse}
                report={viewReport}
                t={t}
                companyTimezone={companyTimezone}
                showSiteName={!isSiteUser}
            />

            {isSiteUser && openReportModal && (
                <IncidentReportModal
                    open={openReportModal}
                    close={handleCloseReportModal}
                    editData={editReport}
                    siteId={siteId}
                    companyId={companyId}
                    companyName={companyName}
                    userId={userId}
                    guards={guardData || []}
                    guardsLoading={isGuardListFetching || isCompanyContextLoading}
                    t={t}
                    onSuccess={() => refetch()}
                />
            )}
        </>
    );
};

export default IncidentReportList;
