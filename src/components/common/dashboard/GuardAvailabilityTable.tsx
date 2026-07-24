"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import Loading from "@/components/common/loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGuardAvailabilityQuery } from "@/hooks/useGuardAvailabilityQuery";
import {
    buildGuardAvailabilityColumns,
    labelGuardAvailabilityRows,
    type LabeledGuardAvailabilityRow,
} from "@/lib/guardAvailabilityPresentation";
import { useAuthStore } from "@/hooks/useAuthStore";
import GuardAvailabilitySectionTable from "@/components/common/dashboard/GuardAvailabilitySectionTable";
import { UserType } from "@/actions/clientCommon";

const SECTION_ROW_LIMIT = 10;
const FREE_GUARDS_ROW_LIMIT = 10;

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
    const companyId =
        adminData?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);

    const {
        rawRows: willBeFreeRawRows,
        total: willBeFreeTotal,
        isFetching: willBeFreeFetching,
        isError: willBeFreeError,
    } = useGuardAvailabilityQuery({
        search: "",
        daysLeft: "7",
        page: 1,
        limit: SECTION_ROW_LIMIT,
    });

    const {
        rawRows: freeGuardRawRows,
        total: freeGuardTotal,
        isFetching: freeGuardFetching,
        isError: freeGuardError,
    } = useGuardAvailabilityQuery({
        search: "",
        daysLeft: "free",
        page: 1,
        limit: FREE_GUARDS_ROW_LIMIT,
    });

    const expiringRows = useMemo(
        () => labelGuardAvailabilityRows(willBeFreeRawRows, t),
        [willBeFreeRawRows, t]
    );

    const freeRows = useMemo(
        () => labelGuardAvailabilityRows(freeGuardRawRows, t),
        [freeGuardRawRows, t]
    );

    const isFetching = willBeFreeFetching || freeGuardFetching;
    const isError = willBeFreeError || freeGuardError;
    const showViewAll =
        willBeFreeTotal > SECTION_ROW_LIMIT || freeGuardTotal > SECTION_ROW_LIMIT;

    const expiringColumns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                webUser,
                companyId,
                companyTimezone,
                idOffset: 0,
                scheduleFromHeader: t("leave.from"),
                scheduleToHeader: t("leave.to"),
            }),
        [t, lng, webUser, companyId, companyTimezone]
    );

    const freeColumns: ColumnDef<LabeledGuardAvailabilityRow>[] = useMemo(
        () =>
            buildGuardAvailabilityColumns({
                t,
                lng,
                webUser,
                companyId,
                companyTimezone,
                idOffset: 0,
                scheduleFromHeader: t("leave.from"),
                scheduleToHeader: t("leave.to"),
                timeLeftHeader: t("general_module.status"),
            }),
        [t, lng, webUser, companyId, companyTimezone]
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
