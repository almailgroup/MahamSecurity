"use client";
import { Button } from "@/components/ui/button";
import { History, MessagesSquare, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Badge } from "@/components/ui/badge";
import { useRouter, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supportTicketList, TicketDetailsPayload } from "@/actions/supportTicketAction";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import DatePickerRange from "@/components/ui/DatePicker";
import {
    getTicketAssignedToLabel,
    REVIEW_STATUS_LABELS,
    REVIEW_STATUS_VARIANTS,
} from "@/helpers/supportTicketHelper";
import AdminAssignTicketModal from "@/modals/AdminAssignTicketModal";
import SupportTicketHistoryModal from "@/modals/SupportTicketHistoryModal";
import SupportTicketExportButtons from "@/components/common/support-ticket/SupportTicketExportButtons";

const CompanySupportTicket = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const statusFromUrl = searchParams?.get("status")?.trim() ?? "";
    const [filterOption, setFilterOption] = useState(
        statusFromUrl === "0" || statusFromUrl === "1" || statusFromUrl === "2" ? statusFromUrl : ""
    );
    const [reviewStatusFilter, setReviewStatusFilter] = useState("");
    const [userOption, setUserOption] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [assignTicket, setAssignTicket] = useState<TicketDetailsPayload | null>(null);
    const [historyTicket, setHistoryTicket] = useState<TicketDetailsPayload | null>(null);
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const { permissions } = permissionProvider();

    const {
        data: listData,
        isFetching,
    } = useQuery(
        useMemo(
            () => ["company-ticket-list", currentPage, limit, searchText, filterOption, reviewStatusFilter, userOption, startDate, endDate],
            [currentPage, limit, searchText, filterOption, reviewStatusFilter, userOption, startDate, endDate]
        ),
        async () => {
            const response = await supportTicketList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                reviewStatus: reviewStatusFilter,
                userType: userOption,
                fromDate: startDate
                    ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD")
                    : undefined,
                toDate: endDate
                    ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD")
                    : undefined,
            });
            if (response?.status == 2) {
                handleApiError(response);
            }
            setTotal(response.meta.total);
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
        }
    );

    // Handle search input
    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    // Handle page change
    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    // Handle rows per page change
    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1); // Reset to first page when changing limit
    };

    const handleSetStartDate = (date: Date | null) => {
        setStartDate(date);
        setCurrentPage(1);
    };

    const handleSetEndDate = (date: Date | null) => {
        setEndDate(date);
        setCurrentPage(1);
    };

    const handleMessageData = (data: TicketDetailsPayload) => {
        router.push(`support-ticket/chat?id=${data?.ticketId}`);
    };

    // Define table columns
    const columns: ColumnDef<TicketDetailsPayload>[] = [
        {
            accessorKey: "id",
            header: t("general_module.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "userData.name",
            header: t("ticket.user_name"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.userData?.name} />,
        },
        {
            accessorKey: "subject",
            header: t("ticket.subject"),
            cell: ({ getValue }) => {
                const value = getValue() as string;
                const truncated = value.length > 30 ? value.slice(0, 30) + "..." : value;
                return <div title={value}>{truncated}</div>;
            },
        },
        {
            accessorKey: "ticketNo",
            header: t("ticket.ticket_no"),
        },
        {
            accessorKey: "assignedTo",
            header: t("ticket.assigned_to"),
            cell: ({ row }) => (
                <TableTruncatedCell
                    value={getTicketAssignedToLabel(
                        row.original,
                        t("ticket.assigned_to_admin"),
                        true
                    )}
                />
            ),
        },
        {
            accessorKey: "reviewStatus",
            header: t("ticket.review_status"),
            cell: ({ row }) => {
                const reviewStatus = row.original.reviewStatus;
                if (reviewStatus === undefined || reviewStatus === null) {
                    return <Badge variant="lightWarning">{t("ticket.review_pending_review")}</Badge>;
                }
                const labelKey = REVIEW_STATUS_LABELS[reviewStatus];
                return (
                    <Badge variant={(REVIEW_STATUS_VARIANTS[reviewStatus] as any) || "lightWarning"}>
                        {labelKey ? t(`ticket.review_${labelKey}`) : "-"}
                    </Badge>
                );
            },
        },
        {
            accessorKey: "status",
            header: t("general_module.status"),
            cell: ({ row }) => {
                const data: any = row.original;
                const variants: any = { 0: "lightDanger", 1: "lightWarning", 2: "lightSuccess" };
                const labels: any = { 0: t("ticket.closed"), 1: t("ticket.pending"), 2: t("ticket.responded") };

                return (
                    <button className="btn btn-link">
                        <Badge variant={variants[data?.status]}>{labels[data?.status] || "-"}</Badge>
                    </button>
                );
            },
        },
        {
            accessorKey: "createdAt",
            header: t("ticket.created_at"),
            cell: ({ getValue }) => {
                const value = getValue() as string | undefined;
                return formatDateInTimezone(value, companyTimezone);
            },
        },
    ];
    const isAdmin = [UserType.ADMIN].includes(adminData.userType);
    const isSubAdminWithPermissions =
        [UserType.SUB_ADMIN].includes(adminData.userType) &&
        permissions.includes("admin_support_ticket_view_chat");
    {
        (isAdmin || isSubAdminWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    const data = row.original;
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {isAdmin && data.canApprove && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightSuccess"
                                                onClick={() => setAssignTicket(data)}
                                            >
                                                <UserPlus size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("ticket.assign_ticket")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => setHistoryTicket(data)}
                                        >
                                            <History size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("ticket.history_title")}</p>
                                    </TooltipContent>
                                </Tooltip>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => handleMessageData(data)}
                                        >
                                            <MessagesSquare size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("general_module.message")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }
    return (
        <>
            <AdminAssignTicketModal
                open={!!assignTicket}
                close={() => setAssignTicket(null)}
                ticket={assignTicket}
                t={t}
                listQueryKey="company-ticket-list"
            />
            <SupportTicketHistoryModal
                open={!!historyTicket}
                close={() => setHistoryTicket(null)}
                ticketId={historyTicket?.ticketId ?? ""}
                ticketSubject={historyTicket?.subject ?? ""}
                t={t}
            />
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={listData || []}
                searchKey="subject ticketNo"
                searchPlaceholder={t("general_module.search")}
                onSearch={handleSearch}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={Math.ceil(total / limit)}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isFetching}
                loadingComponent={<Loading />}
                headerDatePicker={
                    <DatePickerRange
                        className="!px-0 w-full"
                        noMaxDate
                        startDate={startDate}
                        endDate={endDate}
                        setStartDate={handleSetStartDate}
                        setEndDate={handleSetEndDate}
                        timezone={companyTimezone}
                    />
                }
                headerFilters={
                    <>
                        <Select
                            value={filterOption}
                            onValueChange={(value) => {
                                setFilterOption(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("common.select_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="0">{t("common.close")}</SelectItem>
                                    <SelectItem value="1">{t("common.pending")}</SelectItem>
                                    <SelectItem value="2">{t("common.responded")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        <Select
                            value={reviewStatusFilter}
                            onValueChange={(value) => {
                                setReviewStatusFilter(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[180px]">
                                <SelectValue placeholder={t("ticket.select_review_status")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="0">{t("ticket.review_pending_review")}</SelectItem>
                                    <SelectItem value="1">{t("ticket.review_approved")}</SelectItem>
                                    <SelectItem value="2">{t("ticket.review_escalated")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {/* <Select
                            value={userOption}
                            onValueChange={(value) => {
                                setUserOption(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted w-[160px]">
                                <SelectValue placeholder={t("common.select_user_type")} />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value="3">{t("general_module.company")}</SelectItem>
                                    <SelectItem value="4">{t("general_module.supervisor")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select> */}
                    </>
                }
                headerActions={
                    <div className="flex flex-wrap items-center gap-2">
                        <SupportTicketExportButtons
                            t={t}
                            hasData={total > 0}
                            params={{
                                search: searchText,
                                status: filterOption,
                                userType: userOption,
                                reviewStatus: reviewStatusFilter,
                                fromDate: startDate
                                    ? formatDateInTimezone(startDate, companyTimezone, "YYYY-MM-DD")
                                    : undefined,
                                toDate: endDate
                                    ? formatDateInTimezone(endDate, companyTimezone, "YYYY-MM-DD")
                                    : undefined,
                            }}
                        />
                    </div>
                }
            />
        </>
    );
};

export default CompanySupportTicket;
