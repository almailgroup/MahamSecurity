"use client";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getGuardList } from "@/actions/authAction";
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

type Guard = {
    _id: string;
    profileImage?: string;
    name: string;
    email: string;
    tableClass?: any;
};

type GuardTableProps = {
    t: (key: string) => string;
    tableClass?: string;
    lng: string;
};

const GuardTable = ({ t, tableClass, lng }: GuardTableProps) => {
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    // Create query key for react-query
    const { data: guardData, isLoading: isListLoading } = useQuery(
        useMemo(() => ["guardListList", currentPage, limit], [currentPage, limit]),
        async () => {
            const isPermission = true;
            const params: any = {
                page: currentPage,
                limit: limit,
                // isPermission: isPermission,
            };

            const response = await getGuardList(params);
            if (response?.status == 2) {
                handleApiError(response);
            }
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    // Define table columns
    const columns: ColumnDef<Guard>[] = [
        {
            accessorKey: "id",
            header: t("company_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "name",
            header: t("guard_module.guard_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.name} />,
        },
        {
            accessorKey: "email",
            header: t("guard_module.guard_email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.email} />,
        },
        {
            accessorKey: "mobile",
            header: t("site.mobile_no"),
        },
        {
            accessorKey: "isActive",
            header: t("guard_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                return (
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? t("common.actived") : t("common.inactived")}
                    </Badge>
                );
            },
        },
    ];

    return (
        <>
            <DataTable
                tableClass={cn(DATA_TABLE_TRUNCATABLE_CLASS, tableClass)}
                title={t("guard_module.guard_list")}
                columns={columns}
                data={guardData || []}
                showCheckbox={false}
                showPagination={false}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
            />
        </>
    );
};

export default GuardTable;
