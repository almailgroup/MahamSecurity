"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/common/tables/DataTable";
import { DATA_TABLE_TRUNCATABLE_CLASS } from "@/components/common/tables/TableTruncatedCell";
import Loading from "@/components/common/loader";
import GuardAvailabilityFilters from "@/components/common/guard-availability/GuardAvailabilityFilters";
import { useGuardAvailabilityQuery } from "@/hooks/useGuardAvailabilityQuery";
import {
    buildGuardAvailabilityColumns,
    labelGuardAvailabilityRows,
    type LabeledGuardAvailabilityRow,
} from "@/lib/guardAvailabilityPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import SitesWithoutGuardPanel from "@/components/common/guard-availability/SitesWithoutGuardPanel";
import { parseWorkforceTab, syncWorkforceToUrl } from "@/helpers/workforceUrlHelper";

type AvailabilityWorkforceTab =
    | "employee"
    | "siteSupervisor"
    | "sitesWithoutGuard"
    | "sitesWithoutSupervisor";

const AVAILABILITY_WORKFORCE_TABS: readonly AvailabilityWorkforceTab[] = [
    "employee",
    "siteSupervisor",
    "sitesWithoutGuard",
    "sitesWithoutSupervisor",
];

type GuardAvailabilityListProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
};

const GuardAvailabilityList = ({ t, lng }: GuardAvailabilityListProps) => {
    const params = useParams() as { webUser?: string };
    const router = useRouter();
    const searchParams = useSearchParams();
    const webUser = params?.webUser || "";
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const companyId =
        adminData?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);
    const showWorkforceTabs = [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
    ].includes(adminData?.userType as number);

    const workforceFromUrl = searchParams?.get("workforce")?.trim();
    const [workforceTab, setWorkforceTab] = useState<AvailabilityWorkforceTab>(
        () =>
            (parseWorkforceTab(
                workforceFromUrl,
                AVAILABILITY_WORKFORCE_TABS
            ) as AvailabilityWorkforceTab | null) ?? "employee"
    );
    const isSitesWithoutGuardTab = workforceTab === "sitesWithoutGuard";
    const isSitesWithoutSupervisorTab = workforceTab === "sitesWithoutSupervisor";
    const isSitesListTab = isSitesWithoutGuardTab || isSitesWithoutSupervisorTab;
    const isSupervisorWorkforce = workforceTab === "siteSupervisor";
    const assigneeUserType = isSupervisorWorkforce
        ? UserType.SITE_SUPERVISOR
        : UserType.GUARD;

    const [searchName, setSearchName] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [daysFilter, setDaysFilter] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);

    const { rawRows, total, isLoading: isListLoading, isError } = useGuardAvailabilityQuery({
        search: searchName,
        daysLeft: daysFilter,
        page: currentPage,
        limit,
        exactMatch: true,
        assigneeUserType: showWorkforceTabs ? assigneeUserType : UserType.GUARD,
        enabled: !showWorkforceTabs || !isSitesListTab,
    });

    const labeledRows = useMemo(() => labelGuardAvailabilityRows(rawRows, t), [rawRows, t]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const handleSearchSubmit = () => {
        setSearchName(searchInputValue);
        setCurrentPage(1);
    };

    const handleSearchClear = () => {
        setSearchInputValue("");
        setSearchName("");
        setCurrentPage(1);
    };

    const handleDaysFilterChange = (value: string) => {
        setDaysFilter(value);
        setCurrentPage(1);
    };

    const columns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                webUser,
                companyId,
                companyTimezone,
                idOffset: limit * (currentPage - 1),
                personViewPath: isSupervisorWorkforce ? "site-supervisor/view" : "guard/view",
            }),
        [t, lng, webUser, companyId, companyTimezone, limit, currentPage, isSupervisorWorkforce]
    );

    const emptyMessage = isError
        ? t(
              isSupervisorWorkforce
                  ? "dashboard.supervisor_availability_error"
                  : "dashboard.guard_availability_error"
          )
        : t(
              isSupervisorWorkforce
                  ? "dashboard.supervisor_availability_empty"
                  : "dashboard.guard_availability_empty"
          );

    const tableContent = (
        <DataTable
            columns={columns}
            data={labeledRows}
            tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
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
            headerFilters={
                <div className="w-full">
                    <GuardAvailabilityFilters
                        t={t}
                        lng={lng}
                        searchPlaceholderKey={
                            isSupervisorWorkforce
                                ? "dashboard.search_site_supervisor_name_placeholder"
                                : "dashboard.search_guard_name_placeholder"
                        }
                        searchInputValue={searchInputValue}
                        daysFilter={daysFilter}
                        onSearchInputChange={setSearchInputValue}
                        onSearchSubmit={handleSearchSubmit}
                        onSearchClear={handleSearchClear}
                        onDaysFilterChange={handleDaysFilterChange}
                    />
                </div>
            }
            emptyState={
                <div className="py-8 text-center text-sm text-muted-foreground">{emptyMessage}</div>
            }
        />
    );

    if (!showWorkforceTabs) {
        return tableContent;
    }

    return (
        <div className="space-y-6">
            <Tabs
                value={workforceTab}
                onValueChange={(value) => {
                    const next = value as AvailabilityWorkforceTab;
                    setWorkforceTab(next);
                    setSearchInputValue("");
                    setSearchName("");
                    setDaysFilter("");
                    setCurrentPage(1);
                    syncWorkforceToUrl(router, searchParams, next);
                }}
                className="space-y-6"
            >
                <TabsList className="inline-flex h-auto w-fit max-w-full flex-wrap justify-start">
                    <TabsTrigger value="employee">
                        {t("dashboard.tab_guards") || "Employees"}
                    </TabsTrigger>
                    <TabsTrigger value="siteSupervisor">
                        {t("attendance.tab_site_supervisors") || "Site Supervisors"}
                    </TabsTrigger>
                    <TabsTrigger value="sitesWithoutGuard">
                        {t("dashboard.tab_sites_without_guard") || "Sites without employee"}
                    </TabsTrigger>
                    <TabsTrigger value="sitesWithoutSupervisor">
                        {t("dashboard.tab_sites_without_supervisor") || "Sites without supervisor"}
                    </TabsTrigger>
                </TabsList>
                {isSitesListTab ? (
                    <SitesWithoutGuardPanel
                        key={isSitesWithoutSupervisorTab ? "supervisor" : "guard"}
                        t={t}
                        lng={lng}
                        mode={isSitesWithoutSupervisorTab ? "supervisor" : "guard"}
                    />
                ) : (
                    tableContent
                )}
            </Tabs>
        </div>
    );
};

export default GuardAvailabilityList;
