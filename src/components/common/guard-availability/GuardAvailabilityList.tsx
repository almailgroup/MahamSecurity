"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import GuardAvailabilityFilters from "@/components/common/guard-availability/GuardAvailabilityFilters";
import { useGuardAvailabilityQuery } from "@/hooks/useGuardAvailabilityQuery";
import {
    buildGuardAvailabilityColumns,
    filterGuardAvailabilityRows,
    labelGuardAvailabilityRows,
    type LabeledGuardAvailabilityRow,
} from "@/lib/guardAvailabilityPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";

type GuardAvailabilityListProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
};

const GuardAvailabilityList = ({ t, lng }: GuardAvailabilityListProps) => {
    const { adminData } = useAuthStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const [searchName, setSearchName] = useState("");
    const [daysFilter, setDaysFilter] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);

    const { rawRows, isFetching, isError } = useGuardAvailabilityQuery(companyTimezone);

    const labeledRows = useMemo(() => labelGuardAvailabilityRows(rawRows, t), [rawRows, t]);

    const filteredRows = useMemo(
        () => filterGuardAvailabilityRows(labeledRows, searchName, daysFilter),
        [labeledRows, searchName, daysFilter]
    );

    const paginatedRows = useMemo(() => {
        const start = (currentPage - 1) * limit;
        return filteredRows.slice(start, start + limit);
    }, [filteredRows, currentPage, limit]);

    const total = filteredRows.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const handleClearFilters = () => {
        setSearchName("");
        setDaysFilter("");
        setCurrentPage(1);
    };

    const handleSearchNameChange = (value: string) => {
        setSearchName(value);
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
                companyTimezone,
                idOffset: limit * (currentPage - 1),
            }),
        [t, lng, companyTimezone, limit, currentPage]
    );

    return (
        <DataTable
            columns={columns}
            data={paginatedRows}
            totalCount={total}
            currentPage={currentPage}
            limit={limit}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            handleLimitChange={handleLimitChange}
            showCheckbox={false}
            showPagination={true}
            isLoading={isFetching}
            loadingComponent={<Loading />}
            headerFilters={
                <GuardAvailabilityFilters
                    t={t}
                    lng={lng}
                    searchName={searchName}
                    daysFilter={daysFilter}
                    onSearchNameChange={handleSearchNameChange}
                    onDaysFilterChange={handleDaysFilterChange}
                    onClear={handleClearFilters}
                />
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
