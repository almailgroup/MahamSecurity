"use client";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getScheduledTask } from "@/actions/siteAction";
import Loading from "../loader";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { ToggleableTitle } from "@/components/common/ToggleableTitle";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import moment from "moment";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";

type Sites = {
    _id: string;
    startDate: string;
    endDate: string;
    type: number;
    status: number;
    note: string;
    task: {
        _id: string;
        title: string;
        description: string;
        startDate: string;
        endDate: string;
        type: number;
    };
    guard: {
        _id: string;
        name: string;
        email: string;
        mobile: string;
    };
    scheduledTaskDocuments: Array<{
        _id: string;
        name: string;
        fileUrl: string;
        fileType: string;
        fileSize: number;
    }>;
};

const TaskTable = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isSiteLogin = adminData?.userType === UserType.SITE_MANAGEMENT;
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);

    const {
        data: taskData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(() => ["scheduled-task", currentPage, limit], [currentPage, limit]),
        async () => {
            const response = await getScheduledTask({
                page: currentPage,
                limit: limit,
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
            accessorKey: "task.title",
            header: t("task.task_title"),
            cell: ({ row }) => <ToggleableTitle title={row.original.task?.title} t={t} />,
        },
        // Site login: assignee is the site itself — hide misleading "Employee Name" column.
        ...(!isSiteLogin
            ? [
                  {
                      accessorKey: "guard.name",
                      header: t("task.guard_name"),
                      cell: ({ row }) => (
                          <TableTruncatedCell value={row.original.guard?.name} />
                      ),
                  } as ColumnDef<Sites>,
              ]
            : []),
        {
            accessorKey: "startDate",
            header: t("task.start_date"),
            cell: ({ row }) => <div>{moment(row.original.startDate).format("DD-MM-YYYY")}</div>,
        },
        {
            accessorKey: "endDate",
            header: t("task.end_date"),
            cell: ({ row }) => <div>{moment(row.original.endDate).format("DD-MM-YYYY")}</div>,
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const status = row.original.status;
                const statusMap: any = {
                    1: { variant: "lightWarning", label: t("task_status.pending") },
                    2: { variant: "lightPrimary", label: t("task_status.in_progress") },
                    3: { variant: "lightSuccess", label: t("task_status.complete") },
                    4: { variant: "lightDanger", label: t("task_status.canceled") },
                    5: { variant: "lightSecondary", label: t("task.rescheduled") },
                };
                return (
                    <Badge variant={statusMap[status]?.variant || "default"}>{statusMap[status]?.label || "Unknown"}</Badge>
                );
            },
        },
    ];

    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                title={t("task.task_list")}
                columns={columns}
                data={taskData || []}
                showCheckbox={false}
                showPagination={false}
                isLoading={isFetching}
                loadingComponent={<Loading />}
            />
        </>
    );
};

export default TaskTable;
