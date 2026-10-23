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
import { useParams } from "next/navigation";
import { UserType } from "@/actions/clientCommon";

type GuardAvailabilityListProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
};

const GuardAvailabilityList = ({ t, lng }: GuardAvailabilityListProps) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const companyId =
        adminData?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);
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
            }),
        [t, lng, webUser, companyId, companyTimezone, limit, currentPage]
    );

    return (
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
                <div className="py-8 text-center text-sm text-muted-foreground">
                    {isError ? t("dashboard.guard_availability_error") : t("dashboard.guard_availability_empty")}
                </div>
            }
        />
    );
};

export default GuardAvailabilityList;
