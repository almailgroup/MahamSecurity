"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import { Button } from "@/components/ui/button";
import { useGuardAvailabilityQuery } from "@/hooks/useGuardAvailabilityQuery";
import {
    buildGuardAvailabilityColumns,
    labelGuardAvailabilityRows,
    type LabeledGuardAvailabilityRow,
} from "@/lib/guardAvailabilityPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";

const DASHBOARD_ROW_LIMIT = 10;

type GuardAvailabilityTableProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    tableClass?: string;
};

const GuardAvailabilityTable = ({ t, lng, tableClass }: GuardAvailabilityTableProps) => {
    const params = useParams() as { lng: string; webUser: string };
    const { webUser } = params;
    const { adminData } = useAuthStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const { rawRows, isFetching, isError } = useGuardAvailabilityQuery(companyTimezone);

    const labeledRows = useMemo(() => labelGuardAvailabilityRows(rawRows, t), [rawRows, t]);
    const displayRows = useMemo(() => labeledRows.slice(0, DASHBOARD_ROW_LIMIT), [labeledRows]);
    const showViewAll = labeledRows.length > DASHBOARD_ROW_LIMIT;

    const columns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                companyTimezone,
            }),
        [t, lng, companyTimezone]
    );

    return (
        <DataTable
            tableClass={tableClass}
            title={t("dashboard.guard_availability_list")}
            columns={columns}
            data={displayRows}
            showCheckbox={false}
            showPagination={false}
            isLoading={isFetching}
            loadingComponent={<Loading />}
            headerActions={
                showViewAll ? (
                    <Button variant="link" className="h-auto p-0 font-semibold" asChild>
                        <Link href={`/${lng}/${webUser}/scheduling/employee-availability`}>
                            {t("notification.view_all")}
                        </Link>
                    </Button>
                ) : undefined
            }
            emptyState={
                <div className="py-8 text-center text-sm text-muted-foreground">
                    {isError ? t("dashboard.guard_availability_error") : t("dashboard.guard_availability_empty")}
                </div>
            }
        />
    );
};

export default GuardAvailabilityTable;
