"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { useQuery } from "react-query";
import Loading from "@/components/common/loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { employeeAvailabilityApi } from "@/actions/employeeAvailabilityAction";
import { useGuardAvailabilityQuery } from "@/hooks/useGuardAvailabilityQuery";
import {
    buildGuardAvailabilityColumns,
    labelGuardAvailabilityRows,
    type LabeledGuardAvailabilityRow,
} from "@/lib/guardAvailabilityPresentation";
import {
    filterEmployeeAvailabilityByDaysLeft,
    mapEmployeeAvailabilityList,
} from "@/lib/dashboardGuardAvailability";
import { useAuthStore } from "@/hooks/useAuthStore";
import { handleApiError } from "@/lib/validation";
import GuardAvailabilitySectionTable from "@/components/common/dashboard/GuardAvailabilitySectionTable";

const SECTION_ROW_LIMIT = 10;
const EXPIRING_DAY_FILTERS = [1, 2, 3, 4, 5, 6, 7] as const;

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

    const {
        data: expiringData,
        isFetching: isExpiringFetching,
        isError: isExpiringError,
    } = useQuery(
        useMemo(() => ["dashboard-guard-availability-expiring"], []),
        async () => {
            const responses = await Promise.all(
                EXPIRING_DAY_FILTERS.map((day) =>
                    employeeAvailabilityApi({
                        exactDaysLeft: day,
                        page: 1,
                        limit: SECTION_ROW_LIMIT,
                    })
                )
            );

            const errorResponse = responses.find((response) => response?.status === 2);
            if (errorResponse) {
                handleApiError(errorResponse);
                return { rows: [], total: 0 };
            }

            const mergedRows = responses.flatMap((response, index) => {
                const items = Array.isArray(response?.data) ? response.data : [];
                const dayFilter = String(EXPIRING_DAY_FILTERS[index]);

                return filterEmployeeAvailabilityByDaysLeft(
                    mapEmployeeAvailabilityList(items),
                    dayFilter
                );
            });

            const sortedRows = mergedRows
                .filter((row) => row.status === "expiring" || row.status === "gap")
                .sort((a, b) => (a.daysRemaining ?? 0) - (b.daysRemaining ?? 0));

            return {
                rows: sortedRows.slice(0, SECTION_ROW_LIMIT),
                total: sortedRows.length,
            };
        },
        {
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const expiringRawRows = expiringData?.rows ?? [];
    const expiringTotal = expiringData?.total ?? 0;

    const {
        rawRows: freeRawRows,
        total: freeTotal,
        isFetching: isFreeFetching,
        isError: isFreeError,
    } = useGuardAvailabilityQuery({
        daysLeft: "free",
        page: 1,
        limit: SECTION_ROW_LIMIT,
    });

    const expiringRows = useMemo(
        () => labelGuardAvailabilityRows(expiringRawRows, t),
        [expiringRawRows, t]
    );

    const freeRows = useMemo(
        () => labelGuardAvailabilityRows(freeRawRows, t),
        [freeRawRows, t]
    );

    const isFetching = isExpiringFetching || isFreeFetching;
    const isError = isExpiringError || isFreeError;
    const showViewAll = expiringTotal > SECTION_ROW_LIMIT || freeTotal > SECTION_ROW_LIMIT;

    const expiringColumns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                companyTimezone,
                idOffset: 0,
                scheduleFromHeader: t("leave.from"),
                scheduleToHeader: t("leave.to"),
            }),
        [t, lng, companyTimezone]
    );

    const freeColumns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                companyTimezone,
                idOffset: 0,
                scheduleFromHeader: t("leave.from"),
                scheduleToHeader: t("leave.to"),
                timeLeftHeader: t("general_module.status"),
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
                    <Link
                        href={`/${lng}/${webUser}/scheduling/employee-availability`}
                        className="shrink-0 text-sm font-semibold text-secondary hover:underline dark:text-white/80"
                    >
                        {t("notification.view_all")}
                    </Link>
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
                                columns={expiringColumns}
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
                                columns={freeColumns}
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
