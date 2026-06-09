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
    const { adminData } = useAuthStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const { rawRows, total, isFetching, isError } = useGuardAvailabilityQuery();

    const labeledRows = useMemo(() => labelGuardAvailabilityRows(rawRows, t), [rawRows, t]);

    const expiringRows = useMemo(
        () =>
            labeledRows
                .filter((row) => row.status === "expiring")
                .sort((a, b) => (b.daysRemaining ?? 0) - (a.daysRemaining ?? 0))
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

    const freeColumns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                companyTimezone,
                idOffset: expiringRows.length,
            }),
        [t, lng, companyTimezone, expiringRows.length]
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

    const hasAnyRows = expiringRows.length > 0 || freeRows.length > 0;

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
                {!hasAnyRows ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">{emptyMessage}</div>
                ) : (
                    <div className="space-y-6">
                        <div>
                            <h3 className="mb-3 text-sm font-semibold">
                                {t("dashboard.expiring_soon_section")}
                            </h3>
                            <GuardAvailabilitySectionTable
                                columns={columns}
                                data={expiringRows}
                                emptyMessage={t("dashboard.guard_availability_empty")}
                                showHeader={true}
                                tableClass={tableClass}
                            />
                        </div>
                        <div>
                            <h3 className="mb-3 text-sm font-semibold">
                                {t("dashboard.free_guards_section")}
                            </h3>
                            <GuardAvailabilitySectionTable
                                columns={freeColumns}
                                data={freeRows}
                                emptyMessage={t("dashboard.guard_availability_empty")}
                                showHeader={false}
                                tableClass={tableClass}
                            />
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

export default GuardAvailabilityTable;
