"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useQuery } from "react-query";
import { sitesWithoutAssignedGuard, unassignedSiteManagements } from "@/actions/authAction";
import { DataTable } from "@/components/common/tables/DataTable";
import { DATA_TABLE_TRUNCATABLE_CLASS, TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import Loading from "@/components/common/loader";
import { SearchInput } from "@/components/ui/search-input";
import { formatLocalizedNumber } from "@/utils/numeralUtils";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

type SitesWithoutGuardRow = {
    siteManagementId: string;
    siteName: string;
    email: string;
};

type SitesWithoutGuardPanelProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    mode?: "guard" | "supervisor";
};

const SitesWithoutGuardPanel = ({ t, lng, mode = "guard" }: SitesWithoutGuardPanelProps) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyId =
        adminData?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);

    const [searchName, setSearchName] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);

    const isSupervisor = mode === "supervisor";
    const query = useQuery(
        [isSupervisor ? "sites-without-supervisor" : "sites-without-assigned-guard", searchName, currentPage, limit],
        async () => {
            const request = isSupervisor ? unassignedSiteManagements : sitesWithoutAssignedGuard;
            const response = await request({
                search: searchName || undefined,
                page: currentPage,
                limit,
            });
            if (response?.status === 2) {
                handleApiError(response);
                return { rows: [] as SitesWithoutGuardRow[], total: 0 };
            }
            const items = Array.isArray(response?.data) ? response.data : [];
            return {
                rows: items.map((row: SitesWithoutGuardRow) => ({
                    siteManagementId: String(row.siteManagementId ?? ""),
                    siteName: row.siteName || "—",
                    email: row.email || "—",
                })),
                total: response?.meta?.total ?? items.length,
            };
        },
        { refetchOnWindowFocus: false, keepPreviousData: true }
    );

    const rows = query.data?.rows ?? [];
    const total = query.data?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const idOffset = limit * (currentPage - 1);

    const columns: ColumnDef<SitesWithoutGuardRow>[] = useMemo(
        () => [
            {
                id: "index",
                header: t("general_module.id"),
                cell: ({ row }) => (
                    <div>{formatLocalizedNumber(row.index + 1 + idOffset, lng)}</div>
                ),
            },
            {
                accessorKey: "siteName",
                header: t("site.site_management") || t("site.site_name"),
                cell: ({ row }) => {
                    const { siteName, siteManagementId } = row.original;
                    const href =
                        siteManagementId && webUser
                            ? `/${lng}/${webUser}/site/view?id=${siteManagementId}${
                                  companyId ? `&companyId=${companyId}` : ""
                              }`
                            : null;
                    if (!href || !siteName || siteName === "—") {
                        return <TableTruncatedCell value={siteName} />;
                    }
                    return (
                        <a
                            href={href}
                            data-table-truncate="true"
                            className="block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none"
                            title={siteName}
                        >
                            {siteName}
                        </a>
                    );
                },
            },
            {
                accessorKey: "email",
                header: t("site.site_email"),
                cell: ({ row }) => <TableTruncatedCell value={row.original.email} />,
            },
            {
                id: "status",
                header: t("general_module.status"),
                cell: () => (
                    <span className="inline-flex whitespace-normal break-words rounded border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-tight text-amber-800 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-200">
                        {t(isSupervisor ? "dashboard.no_supervisor" : "dashboard.no_guard")}
                    </span>
                ),
            },
        ],
        [t, lng, webUser, companyId, idOffset, isSupervisor]
    );

    const emptyMessage = query.isError
        ? t(isSupervisor ? "dashboard.unassigned_site_managements_error" : "dashboard.sites_without_guard_error")
        : t(isSupervisor ? "dashboard.unassigned_site_managements_empty" : "dashboard.sites_without_guard_empty");

    return (
        <DataTable
            columns={columns}
            data={rows}
            tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
            totalCount={total}
            currentPage={currentPage}
            limit={limit}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            handleLimitChange={(newLimit) => {
                setLimit(newLimit);
                setCurrentPage(1);
            }}
            showCheckbox={false}
            showPagination={true}
            isLoading={query.isLoading}
            loadingComponent={<Loading />}
            headerFilters={
                <div className="w-full max-w-[320px]">
                    <SearchInput
                        placeholder={t("dashboard.search_site_name_placeholder")}
                        value={searchInputValue}
                        onChange={setSearchInputValue}
                        onSearch={() => {
                            setSearchName(searchInputValue);
                            setCurrentPage(1);
                        }}
                        onClear={() => {
                            setSearchInputValue("");
                            setSearchName("");
                            setCurrentPage(1);
                        }}
                        className="w-full"
                    />
                </div>
            }
            emptyState={
                <div className="py-8 text-center text-sm text-muted-foreground">{emptyMessage}</div>
            }
        />
    );
};

export default SitesWithoutGuardPanel;
