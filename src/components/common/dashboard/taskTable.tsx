"use client"
import { useMemo, useState } from "react"
import { useQuery } from "react-query"
import {  getScheduledTask } from "@/actions/siteAction"
import Loading from "../loader"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge"
import { handleApiError } from "@/lib/validation"

type Sites = {
    _id: string
    startDate: string
    endDate: string
    type: number
    status: number
    note: string
    task: {
        _id: string
        title: string
        description: string
        startDate: string
        endDate: string
        type: number
    }
    guard: {
        _id: string
        name: string
        email: string
        mobile: string
    }
    scheduledTaskDocuments: Array<{
        _id: string
        name: string
        fileUrl: string
        fileType: string
        fileSize: number
    }>
}

const TaskTable = ({ t }: { t: (key: string) => string }) => {
    const [currentPage, setCurrentPage] = useState(1)
    const [limit, setLimit] = useState(10)

    const { data: taskData, isFetching, refetch } = useQuery(
        useMemo(() => ["SiteList", currentPage, limit], [currentPage, limit]),
        async () => {
            const isPermission = false
            const response = await getScheduledTask({
                page: currentPage,
                limit: limit,
                isPermission: isPermission,
            })
            if (response?.status == 2) {
                handleApiError(response)
            }
            return response.data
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
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "task.title",
            header: t("task.task_title"),
        },
        {
            accessorKey: "guard.name",
            header: t("task.guard_name"),
        },
        {
            accessorKey: "startDate",
            header: t("task.start_date"),
            cell: ({ row }) => <div>{new Date(row.original.startDate).toLocaleDateString()}</div>,
        },
        {
            accessorKey: "endDate",
            header: t("task.end_date"),
            cell: ({ row }) => <div>{new Date(row.original.endDate).toLocaleDateString()}</div>,
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const status = row.original.status;
                return (
                    <Badge variant={status === 1 ? "lightSuccess" : status === 2 ? "lightWarning" : "lightDanger"}>
                        {status === 1 ? "Completed" : status === 2 ? "In Progress" : "Pending"}
                    </Badge>
                );
            },
        },  
    ]

    return (
        <>
            <DataTable
                title={t("task.task_list")}
                columns={columns}
                data={taskData || []}
                showCheckbox={false}
                showPagination={false}
                isLoading={isFetching}
                loadingComponent={<Loading />}
            />
        </>
    )
}

export default TaskTable