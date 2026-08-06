"use client";

import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon } from "lucide-react";
import { DataTable } from "@/components/common/tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import DatePickerRange from "@/components/ui/DatePicker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { IncompleteTaskPenaltyDecision } from "@/actions/clientCommon";
import { getIncompleteTaskPenaltyListApi } from "@/actions/taskAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { formatAppCurrency } from "@/constants/currency";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { handleApiError } from "@/lib/validation";
import moment from "moment";

interface Props {
    t: (key: string, options?: any) => string;
    lng: string;
}

const TaskPenaltyList = ({ t, lng }: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "UTC";
    const { navigateTo } = useAppNavigation();

    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [searchText, setSearchText] = useState("");
    const [decisionFilter, setDecisionFilter] = useState<string>("ALL");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);

    const { data: listData, isFetching } = useQuery(
        useMemo(
            () => [
                "incomplete-task-penalty-list",
                currentPage,
                limit,
                searchText,
                decisionFilter,
                startDate ? moment(startDate).format("YYYY-MM-DD") : "",
                endDate ? moment(endDate).format("YYYY-MM-DD") : "",
            ],
            [currentPage, limit, searchText, decisionFilter, startDate, endDate]
        ),
        async () => {
            const response = await getIncompleteTaskPenaltyListApi({
                page: currentPage,
                limit,
                search: searchText || undefined,
                decision: decisionFilter === "ALL" ? undefined : decisionFilter,
                startDate: startDate ? moment(startDate).format("YYYY-MM-DD") : undefined,
                endDate: endDate ? moment(endDate).format("YYYY-MM-DD") : undefined,
            });
            if (response?.status === 2) {
                handleApiError(response);
                return { data: [], meta: { total: 0 } };
            }
            return response;
        },
        {
            enabled: Boolean(adminData?._id),
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const columns: ColumnDef<any>[] = useMemo(
        () => [
            {
                accessorKey: "id",
                header: t("general_module.id") || "Id",
                cell: ({ row }) => (
                    <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
                ),
            },
            {
                accessorKey: "guard.name",
                header: t("penalty.guard_name") || "Employee Name",
                cell: ({ row }) => <TableTruncatedCell value={row.original?.guard?.name} />,
            },
            {
                accessorKey: "task.title",
                header: t("task.title") || "Task",
                cell: ({ row }) => <TableTruncatedCell value={row.original?.task?.title} />,
            },
            {
                accessorKey: "startDate",
                header: t("task.start_date") || "Task Date",
                cell: ({ row }) =>
                    formatDateInTimezone(row.original?.startDate || row.original?.endDate, companyTimezone) ||
                    "-",
            },
            {
                id: "decision",
                header: t("penalty.status") || "Status",
                cell: ({ row }) => {
                    const decision = Number(row.original?.incompletePenaltyDecision);
                    if (decision === IncompleteTaskPenaltyDecision.APPLIED) {
                        return (
                            <Badge variant="lightDanger" className="whitespace-nowrap">
                                {t("task.incomplete_penalty_applied") || "Penalty Applied"}
                            </Badge>
                        );
                    }
                    if (decision === IncompleteTaskPenaltyDecision.WAIVED) {
                        return (
                            <Badge variant="lightWarning" className="whitespace-nowrap">
                                {t("task.incomplete_penalty_waived") || "Penalty Skipped"}
                            </Badge>
                        );
                    }
                    return <span className="text-muted-foreground">—</span>;
                },
            },
            {
                id: "amount",
                header: t("penalty.penalty_amount") || "Penalty Amount",
                cell: ({ row }) => {
                    const decision = Number(row.original?.incompletePenaltyDecision);
                    if (decision !== IncompleteTaskPenaltyDecision.APPLIED) {
                        return <span className="text-muted-foreground">—</span>;
                    }
                    return formatAppCurrency(row.original?.incompletePenaltyAmount ?? 0);
                },
            },
            {
                accessorKey: "incompletePenaltyComments",
                header: t("penalty.comments") || "Comments",
                cell: ({ row }) => (
                    <TableTruncatedCell value={row.original?.incompletePenaltyComments || "—"} />
                ),
            },
            {
                accessorKey: "decidedBy.name",
                header: t("penalty.created_by") || "Created By",
                cell: ({ row }) => <TableTruncatedCell value={row.original?.decidedBy?.name || "—"} />,
            },
            {
                accessorKey: "incompletePenaltyDecidedAt",
                header: t("penalty.date") || "Date",
                cell: ({ row }) =>
                    formatDateInTimezone(
                        row.original?.incompletePenaltyDecidedAt,
                        companyTimezone,
                        "DD-MM-YYYY HH:mm"
                    ) || "—",
            },
            {
                id: "actions",
                header: t("general_module.action") || "Action",
                cell: ({ row }) => {
                    const taskId = row.original?.task?._id;
                    if (!taskId) return null;
                    return (
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightPrimary"
                                        onClick={() => navigateTo(`task-details?id=${taskId}`)}
                                    >
                                        <EyeIcon size={18} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("task.view") || "View Task"}</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    );
                },
            },
        ],
        [companyTimezone, currentPage, limit, lng, navigateTo, t]
    );

    const total = Number(listData?.meta?.total ?? 0);

    return (
        <DataTable
            tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
            columns={columns}
            data={listData?.data || []}
            searchKey="guard.name"
            searchPlaceholder={t("common.search") || "Search..."}
            onSearch={(val) => {
                setSearchText(val);
                setCurrentPage(1);
            }}
            inlineHeaderFilters
            totalCount={total}
            currentPage={currentPage}
            limit={limit}
            totalPages={Math.ceil(total / limit) || 1}
            onPageChange={setCurrentPage}
            handleLimitChange={(l) => {
                setLimit(l);
                setCurrentPage(1);
            }}
            showCheckbox={false}
            showPagination={true}
            isLoading={isFetching}
            headerDatePicker={
                <DatePickerRange
                    className="!px-0 w-full"
                    noMaxDate={false}
                    startDate={startDate}
                    endDate={endDate}
                    setStartDate={(d) => {
                        setStartDate(d);
                        setCurrentPage(1);
                    }}
                    setEndDate={(d) => {
                        setEndDate(d);
                        setCurrentPage(1);
                    }}
                    timezone={companyTimezone}
                />
            }
            headerFilters={
                <Select
                    value={decisionFilter === "ALL" ? "" : decisionFilter}
                    onValueChange={(val) => {
                        setDecisionFilter(!val || val === "ALL" || val === " " ? "ALL" : val);
                        setCurrentPage(1);
                    }}
                >
                    <SelectTrigger className="w-[200px] h-9">
                        <SelectValue placeholder={t("common.select_status") || "Select Status"} />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="ALL">{t("common.all") || "All"}</SelectItem>
                        <SelectItem value={String(IncompleteTaskPenaltyDecision.APPLIED)}>
                            {t("task.incomplete_penalty_applied") || "Penalty Applied"}
                        </SelectItem>
                        <SelectItem value={String(IncompleteTaskPenaltyDecision.WAIVED)}>
                            {t("task.incomplete_penalty_waived") || "Penalty Skipped"}
                        </SelectItem>
                    </SelectContent>
                </Select>
            }
        />
    );
};

export default TaskPenaltyList;
