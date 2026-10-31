"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { EyeIcon, Undo2 } from "lucide-react";
import { DataTable } from "@/components/common/tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import DatePickerRange from "@/components/ui/DatePicker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { IncompleteTaskPenaltyDecision, UserType } from "@/actions/clientCommon";
import { getIncompleteTaskPenaltyListApi, revokeIncompleteTaskPenaltyApi } from "@/actions/taskAction";
import { useAuthStore } from "@/hooks/useAuthStore";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import permissionProvider from "@/context/PermissionProvider";
import { formatDateInTimezone, formatPickerDateAsYmd } from "@/helpers/timezoneHelper";
import { formatAppCurrency } from "@/constants/currency";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { handleApiError } from "@/lib/validation";
import RevokePenaltyModal from "@/modals/RevokePenaltyModal";
import { toast } from "react-toastify";
import { useRouter, useSearchParams } from "next/navigation";
import {
    parseWorkforceTab,
    syncWorkforceToUrl,
} from "@/helpers/workforceUrlHelper";

type TaskPenaltyWorkforceTab = "employee" | "siteSupervisor";

interface Props {
    t: (key: string, options?: any) => string;
    lng: string;
    revocableOnly?: boolean;
    lockedDateRange?: { from: Date; to: Date } | null;
    /** When set (e.g. payroll Penalties page), parent owns Employees | Site Supervisors tabs. */
    assigneeUserType?: number;
    hideWorkforceTabs?: boolean;
    /** Payroll Penalty Actions: report list total for the tab badge. */
    onReviewCountChange?: (count: number) => void;
}

const TaskPenaltyList = ({
    t,
    lng,
    revocableOnly = false,
    lockedDateRange = null,
    assigneeUserType: controlledAssigneeUserType,
    hideWorkforceTabs = false,
    onReviewCountChange,
}: Props) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone || "UTC";
    const { navigateTo } = useAppNavigation();
    const { permissions } = permissionProvider();
    const queryClient = useQueryClient();
    const router = useRouter();
    const searchParams = useSearchParams();
    const workforceFromUrl = searchParams?.get("workforce")?.trim();

    const showWorkforceTabs =
        !hideWorkforceTabs &&
        controlledAssigneeUserType == null &&
        [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT].includes(
            adminData?.userType as number
        );
    const [workforceTab, setWorkforceTab] = useState<TaskPenaltyWorkforceTab>(
        () =>
            (parseWorkforceTab(workforceFromUrl) as TaskPenaltyWorkforceTab | null) ??
            "employee"
    );
    const assigneeUserTypeFilter = useMemo(() => {
        if (controlledAssigneeUserType != null) {
            return Number(controlledAssigneeUserType) === UserType.SITE_SUPERVISOR
                ? UserType.SITE_SUPERVISOR
                : UserType.GUARD;
        }
        return workforceTab === "siteSupervisor"
            ? UserType.SITE_SUPERVISOR
            : UserType.GUARD;
    }, [controlledAssigneeUserType, workforceTab]);
    const isSiteSupervisorWorkforceTab =
        Number(assigneeUserTypeFilter) === UserType.SITE_SUPERVISOR;

    const [currentPage, setCurrentPage] = useState(1);
    useEffect(() => {
        const fromUrl = parseWorkforceTab(workforceFromUrl) as TaskPenaltyWorkforceTab | null;
        if (fromUrl && fromUrl !== workforceTab) {
            setWorkforceTab(fromUrl);
            setCurrentPage(1);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- sync URL → tab only
    }, [workforceFromUrl]);
    const [limit, setLimit] = useState(10);
    const [searchText, setSearchText] = useState("");
    const [decisionFilter, setDecisionFilter] = useState<string>(
        revocableOnly ? String(IncompleteTaskPenaltyDecision.APPLIED) : "ALL"
    );
    const effectiveDecisionFilter = revocableOnly
        ? String(IncompleteTaskPenaltyDecision.APPLIED)
        : decisionFilter;
    const [startDate, setStartDate] = useState<Date | null>(lockedDateRange?.from ?? null);
    const [endDate, setEndDate] = useState<Date | null>(lockedDateRange?.to ?? null);
    const [revokeRow, setRevokeRow] = useState<any | null>(null);
    const lockedFromMs = lockedDateRange?.from?.getTime() ?? null;
    const lockedToMs = lockedDateRange?.to?.getTime() ?? null;
    useEffect(() => {
        if (lockedFromMs == null || lockedToMs == null || !lockedDateRange) return;
        setStartDate(lockedDateRange.from);
        setEndDate(lockedDateRange.to);
        setCurrentPage(1);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- sync locked payroll month only
    }, [lockedFromMs, lockedToMs]);
    const effectiveStartDate = lockedDateRange?.from ?? startDate;
    const effectiveEndDate = lockedDateRange?.to ?? endDate;
    /** Payroll locks the month — filter by task startDate so rows match the salary period. */
    const dateField = lockedDateRange ? ("startDate" as const) : ("decidedAt" as const);
    const startDateYmd = formatPickerDateAsYmd(effectiveStartDate) || "";
    const endDateYmd = formatPickerDateAsYmd(effectiveEndDate) || "";

    const canRevokePenalty =
        adminData?.userType === UserType.COMPANY ||
        (adminData?.userType === UserType.COMPANY_ROLE && permissions.includes("penalty_review"));

    const { mutateAsync: revokePenaltyMutation } = useMutation(
        async (payload: { scheduledTaskId: string; revokeReason?: string }) =>
            revokeIncompleteTaskPenaltyApi(payload),
        {
            onSuccess: (data) => {
                if (data?.status === 2) {
                    toast.error((data as any)?.error?.error || t("common.failed"));
                    return;
                }
                toast.success(data?.message || t("penalty.revoke_success") || "Penalty revoked");
                setRevokeRow(null);
                queryClient.invalidateQueries(["incomplete-task-penalty-list"]);
                queryClient.invalidateQueries(["penalty-tabs-pending-counts"]);
            },
            onError: (error: any) => {
                toast.error(error?.message || t("common.failed"));
            },
        }
    );

    const listQueryKey = [
        "incomplete-task-penalty-list",
        currentPage,
        limit,
        searchText,
        effectiveDecisionFilter,
        startDateYmd,
        endDateYmd,
        dateField,
        revocableOnly,
        assigneeUserTypeFilter,
    ] as const;

    const { data: listData, isLoading: isListLoading, isFetching: isListFetching } = useQuery(
        listQueryKey,
        async () => {
            const response = await getIncompleteTaskPenaltyListApi({
                page: currentPage,
                limit,
                search: searchText || undefined,
                decision: effectiveDecisionFilter === "ALL" ? undefined : effectiveDecisionFilter,
                startDate: startDateYmd || undefined,
                endDate: endDateYmd || undefined,
                dateField,
                // Always send explicitly so the SS tab never falls back to Employees on the API.
                assigneeUserType: Number(assigneeUserTypeFilter),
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
            refetchOnMount: true,
            // Payroll: keep rows while refetching so count/table do not flash empty.
            // Workforce tab switch still clears via assigneeUserType in the query key + false below.
            keepPreviousData: Boolean(lockedDateRange),
            onSuccess: (data) => {
                if (!onReviewCountChange) return;
                // Payroll badges are pending-actions only; task rows are already APPLIED.
                if (revocableOnly) {
                    onReviewCountChange(0);
                    return;
                }
                onReviewCountChange(Number(data?.meta?.total ?? 0) || 0);
            },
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
                header: isSiteSupervisorWorkforceTab
                    ? t("scheduling.supervisor_name") ||
                      t("penalty.supervisor_name") ||
                      "Supervisor Name"
                    : t("penalty.guard_name") ||
                      t("scheduling.employee_name") ||
                      "Employee Name",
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
                    if (decision === IncompleteTaskPenaltyDecision.REVOKED) {
                        return (
                            <Badge variant="lightWarning" className="whitespace-nowrap">
                                {t("penalty.revoked") || "Revoked"}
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
                    if (
                        decision !== IncompleteTaskPenaltyDecision.APPLIED &&
                        decision !== IncompleteTaskPenaltyDecision.REVOKED
                    ) {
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
                    const scheduledTaskId = row.original?._id;
                    const decision = Number(row.original?.incompletePenaltyDecision);
                    const showRevoke =
                        canRevokePenalty && decision === IncompleteTaskPenaltyDecision.APPLIED;
                    if (!taskId && !showRevoke) return null;
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {taskId && (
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
                                )}
                                {showRevoke && scheduledTaskId && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightDanger"
                                                onClick={() => setRevokeRow(row.original)}
                                            >
                                                <Undo2 size={18} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("penalty.revoke") || "Revoke"}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                            </div>
                        </TooltipProvider>
                    );
                },
            },
        ],
        [
            canRevokePenalty,
            companyTimezone,
            currentPage,
            isSiteSupervisorWorkforceTab,
            limit,
            lng,
            navigateTo,
            t,
        ]
    );

    const total = Number(listData?.meta?.total ?? 0);

    const tableContent = (
        <>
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
                isLoading={isListLoading || (Boolean(lockedDateRange) && isListFetching && !listData)}
                headerDatePicker={
                    lockedDateRange ? undefined : (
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
                    )
                }
                headerFilters={
                    !revocableOnly ? (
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
                                <SelectItem value={String(IncompleteTaskPenaltyDecision.REVOKED)}>
                                    {t("penalty.revoked") || "Revoked"}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                    ) : undefined
                }
            />
            <RevokePenaltyModal
                open={Boolean(revokeRow)}
                close={() => setRevokeRow(null)}
                t={t}
                onSubmit={async (payload) => {
                    if (!revokeRow?._id) return;
                    await revokePenaltyMutation({
                        scheduledTaskId: String(revokeRow._id),
                        revokeReason: payload.revokeReason,
                    });
                }}
            />
        </>
    );

    if (!showWorkforceTabs) {
        return tableContent;
    }

    return (
        <div className="space-y-6">
            <Tabs
                value={workforceTab}
                onValueChange={(value) => {
                    const next = value as TaskPenaltyWorkforceTab;
                    setWorkforceTab(next);
                    setCurrentPage(1);
                    syncWorkforceToUrl(router, searchParams, next);
                }}
                className="space-y-6"
            >
                <TabsList className="grid w-full max-w-[480px] grid-cols-2">
                    <TabsTrigger value="employee">
                        {t("attendance.tab_employees") || "Employees"}
                    </TabsTrigger>
                    <TabsTrigger value="siteSupervisor">
                        {t("attendance.tab_site_supervisors") || "Site Supervisors"}
                    </TabsTrigger>
                </TabsList>
                {tableContent}
            </Tabs>
        </div>
    );
};

export default TaskPenaltyList;
