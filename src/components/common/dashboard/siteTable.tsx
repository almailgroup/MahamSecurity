"use client"
import { useMemo, useState } from "react"
import { useQuery } from "react-query"
import { sitesList } from "@/actions/siteAction"
import Loading from "../loader"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import { handleApiError } from "@/lib/validation"

type Sites = {
    _id: string
    profileImage?: string
    name: string
    email: string
}

const SiteTable = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("")
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)
    const [total, setTotal] = useState(0)

    const { data: siteData, isFetching, refetch } = useQuery(
        useMemo(() => ["SiteList", currentPage, limit, searchText], [currentPage, limit, searchText]),
        async () => {
            const response = await sitesList({
                search: searchText,
                page: currentPage,
                limit: limit,
                isActive: "1",
            })
            if (response?.status == 2) {
                handleApiError(response)
            }
            setTotal(response.meta.total)
            return response.data
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page)
    }

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit)
        setCurrentPage(1) // Reset to first page when changing limit
    }

    // Define table columns
    const columns: ColumnDef<Sites>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "name",
            header: t("site.site_name"),
        },
        {
            accessorKey: "email",
            header: t("site.site_email"),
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
                    <Badge variant={data?.isActive === 1 ? "lightSuccess" : "lightDanger"}>
                        {data?.isActive === 1 ? "Active" : "Inactive"}
                    </Badge>
                );
            },
        },
    ]

    return (
        <>
            <DataTable
                title={t("site.site_list")}
                columns={columns}
                data={siteData || []}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={false}
                isLoading={isFetching}
                loadingComponent={<Loading />}
            />
        </>
    )
}

export default SiteTable