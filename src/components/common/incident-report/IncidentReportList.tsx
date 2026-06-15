"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { DataTable } from "../tables/DataTable";
import Loading from "../loader";
import { GuardSiteSearchSelect } from "@/components/common/guard/GuardSiteSearchSelect";
import { GuardSearchSelect } from "@/components/common/guard/GuardSearchSelect";
import { listIncidentReportsApi } from "@/actions/incidentReportAction";
import type { IncidentReportPayload } from "@/actions/incidentReportTypes";
import { sitesList } from "@/actions/siteAction";
import { getGuardList, getProfile } from "@/actions/authAction";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { handleApiError } from "@/lib/validation";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import IncidentReportResponseModal from "./IncidentReportResponseModal";

interface IncidentReportListProps {
    t: (key: string) => string;
    lng: string;
}

const resolveIncidentReportIds = (adminData: any, filterSiteId: string, profileData?: any) => {
    const userType = adminData?.userType;

    if (userType === UserType.SITES) {
        return {
            companyId:
                adminData?.companyId ||
                adminData?.company?._id ||
                profileData?.companyId ||
                profileData?.company?._id ||
                profileData?.company ||
                "",
            siteId: adminData?._id || adminData?.id || "",
        };
    }

    if (userType === UserType.COMPANY) {
        return {
            companyId: adminData?._id || adminData?.id || "",
            siteId: filterSiteId,
        };
    }

    if (userType === UserType.SUPERVISOR) {
        return {
            companyId: adminData?.companyId || adminData?.company?._id || adminData?._id || adminData?.id || "",
            siteId: filterSiteId,
        };
    }

    return {
        companyId: adminData?._id || adminData?.id || "",
        siteId: filterSiteId,
    };
};

const IncidentReportList = ({ t, lng }: IncidentReportListProps) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [siteId, setSiteId] = useState("");
    const [guardId, setGuardId] = useState("");
    const [openResponseModal, setOpenResponseModal] = useState(false);
    const [selectedReport, setSelectedReport] = useState<IncidentReportPayload | null>(null);

    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyTimezone = adminData?.attendanceTimezone ?? "";
    const isSiteUser = adminData?.userType === UserType.SITES;

    const { data: profileData } = useQuery(
        useMemo(() => ["adminProfile", "incident-reports"], []),
        async () => {
            const response = await getProfile();
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            return response?.data;
        },
        {
            enabled: isSiteUser,
            refetchOnWindowFocus: false,
            staleTime: 60_000,
        }
    );

    const { companyId, siteId: resolvedSiteId } = resolveIncidentReportIds(adminData, siteId, profileData);

    const { data: siteData } = useQuery(
        useMemo(() => ["siteListForIncidentReports"], []),
        async () => {
            const response = await sitesList({});
            if (response?.status === 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled:
                !isSiteUser &&
                (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list")),
            refetchOnWindowFocus: false,
        }
    );

    const { data: guardData } = useQuery(
        useMemo(() => ["guard-list-for-incident-reports", resolvedSiteId], [resolvedSiteId]),
        async () => {
            const response = await getGuardList({
                siteId: resolvedSiteId || undefined,
            });
            if (response?.status === 2) {
                handleApiError(response);
            }
            return response?.data;
        },
        {
            enabled:
                adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list"),
            refetchOnWindowFocus: false,
        }
    );

    const {
        data: listData,
        isFetching,
        isError,
    } = useQuery(
        useMemo(
            () => ["incident-reports-list", currentPage, limit, searchText, companyId, resolvedSiteId, guardId],
            [currentPage, limit, searchText, companyId, resolvedSiteId, guardId]
        ),
        async () => {
            const response = await listIncidentReportsApi({
                page: currentPage,
                limit,
                search: searchText,
                companyId,
                siteId: resolvedSiteId,
                guardId,
            });

            if (response?.status === 2) {
                handleApiError(response);
            }

            setTotal(response?.meta?.total || 0);
            return response?.data || [];
        },
        {
            enabled: !!companyId || (isSiteUser && !!resolvedSiteId),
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

    const statusMap: Record<string, { label: string; variant: "lightWarning" | "lightPrimary" | "lightSuccess" | "lightDanger" | "light" }> =
        {
            "1": { label: t("incident_report.status_pending"), variant: "lightWarning" },
            "2": { label: t("incident_report.status_in_progress"), variant: "lightPrimary" },
            "3": { label: t("incident_report.status_resolved"), variant: "lightSuccess" },
            "4": { label: t("incident_report.status_rejected"), variant: "lightDanger" },
        };

    const columns: ColumnDef<IncidentReportPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        ...(!isSiteUser
            ? [
                  {
                      accessorKey: "site.name",
                      header: t("site.site_name"),
                      cell: ({ row }: { row: { original: IncidentReportPayload } }) => (
                          <div>{row.original.site?.name || "-"}</div>
                      ),
                  } as ColumnDef<IncidentReportPayload>,
              ]
            : []),
        {
            accessorKey: "guard.name",
            header: t("guard_module.guard_name"),
            cell: ({ row }) => <div>{row.original.guard?.name || row.original.user?.name || "-"}</div>,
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
                return value ? formatDateInTimezone(value, companyTimezone, "DD MMM YYYY, hh:mm A") : "-";
            },
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const statusKey = String(row.original.status ?? "");
                const statusInfo = statusMap[statusKey] || { label: t("incident_report.status_unknown"), variant: "light" as const };
                return <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>;
            },
        },
        {
            id: "actions",
            header: t("general_module.actions"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="sm"
                                variant="lightPrimary"
                                onClick={() => handleOpenResponse(row.original)}
                            >
                                <MessageSquareText className="w-4 h-4" />
                                <span className="ml-1 hidden sm:inline">{t("incident_report.response")}</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>{t("incident_report.view_response")}</TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            ),
        },
    ];

    const showSiteFilter =
        !isSiteUser && (adminData?.userType !== UserType.SUPERVISOR || permissions.includes("site_list"));
    const showGuardFilter =
        adminData?.userType !== UserType.SUPERVISOR || permissions.includes("guard_list");

    if (!companyId && !(isSiteUser && resolvedSiteId)) {
        return (
            <div className="flex items-center justify-center min-h-[300px] text-muted-foreground">
                {isSiteUser && !profileData ? <Loading /> : t("incident_report.missing_context")}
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
                        showSiteFilter || showGuardFilter ? (
                            <>
                                {showSiteFilter && (
                                    <GuardSiteSearchSelect
                                        sites={siteData || []}
                                        value={siteId || "all"}
                                        onChange={(value: string) => {
                                            setSiteId(value === "all" ? "" : value);
                                            setGuardId("");
                                            setCurrentPage(1);
                                        }}
                                        placeholder={t("shifting.select_site")}
                                        searchPlaceholder={t("guard_module.search_site_here")}
                                        noResultsText={t("general_module.no_sites_found")}
                                        extraOption={{ _id: "all", name: t("common.all") }}
                                        clearSentinelId="all"
                                        triggerClassName="input-class text-muted w-[160px] h-10 text-sm"
                                    />
                                )}
                                {showGuardFilter && (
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
                                )}
                            </>
                        ) : undefined
                    }
                />
            )}

            <IncidentReportResponseModal
                open={openResponseModal}
                close={handleCloseResponse}
                report={selectedReport}
                t={t}
            />
        </>
    );
};

export default IncidentReportList;
