"use client";

import { useMemo } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { sitesWithoutAssignedGuard, unassignedSiteManagements } from "@/actions/authAction";
import Loading from "@/components/common/loader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { flexRender, getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { cn } from "@/lib/utils";
import { TABLE_TRUNCATED_TD_CLASS } from "@/components/common/tables/TableTruncatedCell";
import { formatTableRowIndex } from "@/utils/numeralUtils";

type UnassignedSiteRow = {
    siteManagementId: string;
    siteName: string;
    email: string;
};

type UnassignedSiteManagementsProps = {
    t: (key: string) => string;
    lng: string;
    tableClass?: string;
    variant?: "supervisor" | "employee";
};

const UnassignedSiteManagements = ({
    t,
    lng,
    tableClass,
    variant = "supervisor",
}: UnassignedSiteManagementsProps) => {
    const isEmployee = variant === "employee";
    const query = useQuery(
        [isEmployee ? "sites-without-assigned-guard-dashboard" : "unassigned-site-managements"],
        async () => {
            const response = isEmployee ? await sitesWithoutAssignedGuard() : await unassignedSiteManagements();
            if (response?.status === 2) {
                throw new Error(isEmployee ? "sites-without-assigned-guard" : "unassigned-site-managements");
            }
            const rows = Array.isArray(response?.data) ? response.data : [];
            return rows.map((row: UnassignedSiteRow) => ({
                siteManagementId: String(row.siteManagementId ?? ""),
                siteName: row.siteName || "—",
                email: row.email || "—",
            }));
        },
        { refetchOnWindowFocus: false }
    );

    const columns: ColumnDef<UnassignedSiteRow>[] = useMemo(
        () => [
            {
                id: "index",
                header: t("general_module.id"),
                cell: ({ row }) => formatTableRowIndex(row.index, query.data?.length || 1, 1, lng),
            },
            {
                accessorKey: "siteName",
                header: t("site.site_management"),
                cell: ({ row }) => row.original.siteName,
            },
            {
                accessorKey: "email",
                header: t("site.site_email"),
                cell: ({ row }) => row.original.email,
            },
            {
                id: "status",
                header: t("general_module.status"),
                cell: () => (
                    <span className="inline-flex whitespace-normal break-words rounded border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-tight text-amber-800 dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-200">
                        {t(isEmployee ? "dashboard.no_guard" : "dashboard.no_supervisor")}
                    </span>
                ),
            },
        ],
        [t, lng, query.data?.length, isEmployee]
    );

    const table = useReactTable({
        data: query.data ?? [],
        columns,
        getCoreRowModel: getCoreRowModel(),
    });

    const emptyMessage = query.isError
        ? t(isEmployee ? "dashboard.sites_without_guard_error" : "dashboard.unassigned_site_managements_error")
        : t(isEmployee ? "dashboard.sites_without_guard_empty" : "dashboard.unassigned_site_managements_empty");

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    {t(isEmployee ? "dashboard.tab_sites_without_guard" : "dashboard.unassigned_site_managements")}
                </CardTitle>
            </CardHeader>
            <CardContent className="p-4 pt-0 xl:p-6 xl:pt-0">
                {query.isLoading ? (
                    <Loading />
                ) : (
                    <div className="w-full">
                        <div className={cn("mb-4", tableClass)}>
                            <Table>
                                <THead>
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <TR key={headerGroup.id} className="dark:border-primary/50">
                                            {headerGroup.headers.map((header) => (
                                                <TH key={header.id}>
                                                    {header.isPlaceholder
                                                        ? null
                                                        : flexRender(header.column.columnDef.header, header.getContext())}
                                                </TH>
                                            ))}
                                        </TR>
                                    ))}
                                </THead>
                                <TBody className="[&_tr:last-child]:border-b">
                                    {table.getRowModel().rows.length > 0 ? (
                                        table.getRowModel().rows.map((row) => (
                                            <TR key={row.id}>
                                                {row.getVisibleCells().map((cell) => (
                                                    <TD key={cell.id} className={cn(TABLE_TRUNCATED_TD_CLASS, "text-start")}>
                                                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                    </TD>
                                                ))}
                                            </TR>
                                        ))
                                    ) : (
                                        <TR>
                                            <TD colSpan={columns.length} className="h-24 text-center">
                                                {emptyMessage}
                                            </TD>
                                        </TR>
                                    )}
                                </TBody>
                            </Table>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};

export default UnassignedSiteManagements;
