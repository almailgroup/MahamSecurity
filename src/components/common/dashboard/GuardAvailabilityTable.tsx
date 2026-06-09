"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/common/tables/DataTable";
import Loading from "@/components/common/loader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { fetchDashboardGuardAvailability } from "@/actions/dashboardGuardAvailabilityAction";
import type { GuardAvailabilityRow } from "@/lib/dashboardGuardAvailability";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { cn } from "@/lib/utils";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";

type GuardAvailabilityTableProps = {
    t: (key: string, options?: Record<string, string | number>) => string;
    lng: string;
    tableClass?: string;
};

const GuardAvailabilityTable = ({ t, lng, tableClass }: GuardAvailabilityTableProps) => {
    const { adminData } = useAuthStore();
    const companyTimezone = adminData?.attendanceTimezone;

    const formatScheduleDate = (value: string | Date | null | undefined) => {
        if (!value) return "—";
        const formatted = formatDateInTimezone(value, companyTimezone);
        return formatted === "-" ? "—" : formatted;
    };
    const [searchName, setSearchName] = useState("");
    const [daysFilter, setDaysFilter] = useState("");

    const { data: rawRows = [], isFetching, isError } = useQuery(
        useMemo(() => ["dashboard-guard-availability", companyTimezone], [companyTimezone]),
        async () => {
            const response = await fetchDashboardGuardAvailability(companyTimezone);
            if (response?.status === 2) {
                handleApiError(response);
                return [];
            }
            return response.data ?? [];
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    const labeledRows = useMemo(
        () =>
            rawRows.map((row) => ({
                ...row,
                timeLeftLabel: row.isFreeGuard
                    ? t("dashboard.free_guard")
                    : row.daysRemaining === 1
                      ? t("dashboard.days_remaining_one")
                      : t("dashboard.days_remaining_other", {
                            count: row.daysRemaining ?? 0,
                        }),
            })),
        [rawRows, t]
    );

    const filteredRows = useMemo(() => {
        let rows = labeledRows;

        if (searchName.trim()) {
            const query = searchName.trim().toLowerCase();
            rows = rows.filter((row) => row.guardName.toLowerCase().includes(query));
        }

        if (daysFilter) {
            if (daysFilter === "free") {
                rows = rows.filter((row) => row.isFreeGuard);
            } else {
                const days = Number(daysFilter);
                rows = rows.filter((row) => !row.isFreeGuard && row.daysRemaining === days);
            }
        }

        return rows;
    }, [labeledRows, searchName, daysFilter]);

    const handleClearFilters = () => {
        setSearchName("");
        setDaysFilter("");
    };

    const columns: ColumnDef<GuardAvailabilityRow>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1), lng)}</div>
            ),
        },
        {
            accessorKey: "guardName",
            header: t("guard_module.guard_name"),
        },
        {
            accessorKey: "siteName",
            header: t("site.site_name"),
        },
        {
            accessorKey: "scheduleFrom",
            header: t("dashboard.schedule_from"),
            cell: ({ row }) => <div>{formatScheduleDate(row.original.scheduleFrom)}</div>,
        },
        {
            accessorKey: "scheduleTo",
            header: t("dashboard.schedule_to"),
            cell: ({ row }) => <div>{formatScheduleDate(row.original.scheduleTo)}</div>,
        },
        {
            accessorKey: "timeLeftLabel",
            header: t("dashboard.time_left"),
            cell: ({ row }) => {
                const { isFreeGuard, timeLeftLabel } = row.original;
                return (
                    <span
                        className={cn(
                            "inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-medium",
                            isFreeGuard
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                                : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        )}
                    >
                        {timeLeftLabel}
                    </span>
                );
            },
        },
    ];

    const headerFilters = (
        <div className="flex flex-col gap-3 w-full sm:flex-row sm:flex-wrap sm:items-end">
            <div className="flex-1 min-w-[200px]">
                <label className="block text-sm font-medium mb-1.5">{t("dashboard.search_guard_name")}</label>
                <Input
                    value={searchName}
                    onChange={(e) => setSearchName(e.target.value)}
                    placeholder={t("dashboard.search_guard_name_placeholder")}
                    className="h-10"
                />
            </div>
            <div className="w-full sm:w-[180px]">
                <label className="block text-sm font-medium mb-1.5">{t("dashboard.filter_days")}</label>
                <Select value={daysFilter || undefined} onValueChange={setDaysFilter}>
                    <SelectTrigger className="input-class h-10 text-sm">
                        <SelectValue placeholder={t("dashboard.filter_days_placeholder")} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="free">{t("dashboard.free_guard")}</SelectItem>
                        {[1, 2, 3, 4, 5, 6, 7].map((day) => (
                            <SelectItem key={day} value={String(day)}>
                                {convertToArabicNumerals(String(day), lng)}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
            <Button type="button" variant="outline" className="h-10" onClick={handleClearFilters}>
                {t("dashboard.clear_filters")}
            </Button>
        </div>
    );

    return (
        <DataTable
            tableClass={tableClass}
            title={t("dashboard.guard_availability_list")}
            columns={columns}
            data={filteredRows}
            showCheckbox={false}
            showPagination={false}
            isLoading={isFetching}
            loadingComponent={<Loading />}
            headerFilters={headerFilters}
            emptyState={
                <div className="py-8 text-center text-sm text-muted-foreground">
                    {isError ? t("dashboard.guard_availability_error") : t("dashboard.guard_availability_empty")}
                </div>
            }
        />
    );
};

export default GuardAvailabilityTable;
