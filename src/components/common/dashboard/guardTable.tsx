"use client";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getGuardList } from "@/actions/authAction";
import Loading from "../loader";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import { convertToArabicNumerals } from "@/utils/numeralUtils";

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
    const { data: guardData, isFetching } = useQuery(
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
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        {
            accessorKey: "name",
            header: t("guard_module.guard_name"),
        },
        {
            accessorKey: "email",
            header: t("guard_module.guard_email"),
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
                tableClass={tableClass}
                title={t("guard_module.guard_list")}
                columns={columns}
                data={guardData || []}
                showCheckbox={false}
                showPagination={false}
                isLoading={isFetching}
                loadingComponent={<Loading />}
            />
        </>
    );
};

export default GuardTable;
