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
    workforce?: "guard" | "siteSupervisor";
};

const GuardAvailabilityTable = ({ t, lng, tableClass, workforce = "guard" }: GuardAvailabilityTableProps) => {
    const params = useParams() as { lng: string; webUser: string };
    const { webUser } = params;
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const companyId =
        adminData?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);
    const isSupervisorWorkforce = workforce === "siteSupervisor";
    const assigneeUserType = isSupervisorWorkforce ? UserType.SITE_SUPERVISOR : UserType.GUARD;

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
        assigneeUserType,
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
        assigneeUserType,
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
                personViewPath: isSupervisorWorkforce ? "site-supervisor/view" : "guard/view",
            }),
        [t, lng, webUser, companyId, companyTimezone, isSupervisorWorkforce]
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
                showTimeLeft: false,
                personViewPath: isSupervisorWorkforce ? "site-supervisor/view" : "guard/view",
            }),
        [t, lng, webUser, companyId, companyTimezone, isSupervisorWorkforce]
    );

    const emptyMessage = isError
        ? t(isSupervisorWorkforce ? "dashboard.supervisor_availability_error" : "dashboard.guard_availability_error")
        : t(isSupervisorWorkforce ? "dashboard.supervisor_availability_empty" : "dashboard.guard_availability_empty");
    const cardTitle = t(
        isSupervisorWorkforce ? "dashboard.supervisor_availability_list" : "dashboard.guard_availability_list"
    );
    const freeSectionTitle = t(
        isSupervisorWorkforce ? "dashboard.free_supervisors_section" : "dashboard.free_guards_section"
    );

    if (isFetching) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle>{cardTitle}</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pb-4 pt-0 xl:p-6 xl:pb-6 xl:pt-0">
                    <Loading />
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
                <CardTitle>{cardTitle}</CardTitle>
                {showViewAll ? (
                    <Link
                        href={`/${lng}/${webUser}/scheduling/employee-availability${
                            isSupervisorWorkforce ? "?workforce=siteSupervisor" : ""
                        }`}
                        className="shrink-0 text-sm font-semibold text-secondary hover:underline dark:text-white/80"
                    >
                        {t("notification.view_all")}
                    </Link>
                ) : null}
            </CardHeader>
            <CardContent className="p-4 pb-4 pt-0 xl:p-6 xl:pb-6 xl:pt-0">
                <div className="mt-4 grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 xl:mt-6">
                    <Card className="flex h-auto flex-col">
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
                    <Card className="flex h-auto flex-col">
                        <CardHeader className="border-b border-border px-4 py-3 xl:px-6">
                            <h3 className="text-sm font-semibold">
                                {freeSectionTitle}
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
