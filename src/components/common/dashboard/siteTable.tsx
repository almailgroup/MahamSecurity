"use client";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { sitesList } from "@/actions/siteAction";
import Loading from "../loader";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { cn } from "@/lib/utils";

type Sites = {
    _id: string;
    profileImage?: string;
    name: string;
    email: string;
    tableClass?: any;
};

type SiteTableProps = {
    t: (key: string) => string;
    tableClass?: string;
    lng: string;
};

const SiteTable = ({ t, tableClass, lng }: SiteTableProps) => {
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);

    const { data: siteData, isLoading: isListLoading } = useQuery(
        useMemo(() => ["SiteList", currentPage, limit], [currentPage, limit]),
        async () => {
            const isPermission = true;
            const response = await sitesList({
                page: currentPage,
                limit: limit,
                isPermission: isPermission,
            });
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // Define table columns
    const columns: ColumnDef<Sites>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "name",
            header: t("site.site_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "email",
            header: t("site.site_email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.email} />,
        },
        {
            accessorKey: "mobile",
            header: t("site.mobile_no"),
        },
        {
            accessorKey: "isActive",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                return (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"} className="capitalize">
                        {data?.isActive === 1 ? t("common.active") : t("common.inactive")}
                    </Badge>
                );
            },
        },
    ];

    return (
        <>
            <DataTable
                tableClass={cn(DATA_TABLE_TRUNCATABLE_CLASS, tableClass)}
                title={t("site.site_list")}
                columns={columns}
                data={siteData || []}
                showCheckbox={false}
                showPagination={false}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
            />
        </>
    );
};

export default SiteTable;
