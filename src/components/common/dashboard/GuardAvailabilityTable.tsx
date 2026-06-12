"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import Loading from "@/components/common/loader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGuardAvailabilityQuery } from "@/hooks/useGuardAvailabilityQuery";
import {
    buildGuardAvailabilityColumns,
    labelGuardAvailabilityRows,
    type LabeledGuardAvailabilityRow,
} from "@/lib/guardAvailabilityPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import GuardAvailabilitySectionTable from "@/components/common/dashboard/GuardAvailabilitySectionTable";

const SECTION_ROW_LIMIT = 5;
const DASHBOARD_TOTAL_LIMIT = 10;

type GuardAvailabilityTableProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    tableClass?: string;
};

const GuardAvailabilityTable = ({ t, lng, tableClass }: GuardAvailabilityTableProps) => {
    const params = useParams() as { lng: string; webUser: string };
    const { webUser } = params;
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const { rawRows, total, isFetching, isError } = useGuardAvailabilityQuery();

    const labeledRows = useMemo(() => labelGuardAvailabilityRows(rawRows, t), [rawRows, t]);

    const expiringRows = useMemo(
        () =>
            labeledRows
                .filter((row) => row.status === "expiring" || row.status === "gap")
                .sort((a, b) => (a.daysRemaining ?? 0) - (b.daysRemaining ?? 0))
                .slice(0, SECTION_ROW_LIMIT),
        [labeledRows]
    );

    const freeRows = useMemo(
        () =>
            labeledRows
                .filter((row) => row.status === "free")
                .slice(0, SECTION_ROW_LIMIT),
        [labeledRows]
    );

    const showViewAll = total > DASHBOARD_TOTAL_LIMIT;

    const columns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                companyTimezone,
                idOffset: 0,
            }),
        [t, lng, companyTimezone]
    );

    const emptyMessage = isError
        ? t("dashboard.guard_availability_error")
        : t("dashboard.guard_availability_empty");

    if (isFetching) {
        return (
            <Card className="mb-6">
                <CardHeader>
                    <CardTitle>{t("dashboard.guard_availability_list")}</CardTitle>
                </CardHeader>
                <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                    <Loading />
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between gap-4">
                <CardTitle>{t("dashboard.guard_availability_list")}</CardTitle>
                {showViewAll ? (
                    <Button variant="link" className="h-auto p-0 font-semibold" asChild>
                        <Link href={`/${lng}/${webUser}/scheduling/employee-availability`}>
                            {t("notification.view_all")}
                        </Link>
                    </Button>
                ) : null}
            </CardHeader>
            <CardContent className="p-4 xl:p-6 pt-0 xl:pt-0">
                <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2 md:items-stretch xl:mt-6">
                    <Card className="flex min-h-full flex-col gap-0">
                        <CardHeader className="border-b border-border px-4 py-3 xl:px-6">
                            <h3 className="text-sm font-semibold">
                                {t("dashboard.expiring_soon_section")}
                            </h3>
                        </CardHeader>
                        <CardContent className="p-4 xl:p-6">
                            <GuardAvailabilitySectionTable
                                columns={columns}
                                data={expiringRows}
                                emptyMessage={emptyMessage}
                                tableClass={tableClass}
                            />
                        </CardContent>
                    </Card>
                    <Card className="flex min-h-full flex-col gap-0">
                        <CardHeader className="border-b border-border px-4 py-3 xl:px-6">
                            <h3 className="text-sm font-semibold">
                                {t("dashboard.free_guards_section")}
                            </h3>
                        </CardHeader>
                        <CardContent className="p-4 xl:p-6">
                            <GuardAvailabilitySectionTable
                                columns={columns}
                                data={freeRows}
                                emptyMessage={emptyMessage}
                                tableClass={tableClass}
                            />
                        </CardContent>
                    </Card>
                </div>
            </CardContent>
        </Card>
    );
};

export default GuardAvailabilityTable;
