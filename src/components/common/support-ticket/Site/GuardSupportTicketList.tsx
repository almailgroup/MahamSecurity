"use client";
import { Button } from "@/components/ui/button";
import { History, MessagesSquare } from "lucide-react";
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
import { useParams, useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supportTicketList, TicketDetailsPayload } from "@/actions/supportTicketAction";
import {
    EntityDetailLink,
    resolveCompanyIdForDetailLink,
    resolveEntityId,
} from "@/components/common/EntityDetailLink";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { getTicketAssignedToLabel, canShowSupportTicketChat } from "@/helpers/supportTicketHelper";
import DatePickerRange from "@/components/ui/DatePicker";
import SupportTicketHistoryModal from "@/modals/SupportTicketHistoryModal";
import SupportTicketExportButtons from "@/components/common/support-ticket/SupportTicketExportButtons";

const GuardSupportTicket = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const companyId = resolveCompanyIdForDetailLink(adminData);
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [filterOption, setFilterOption] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [historyTicket, setHistoryTicket] = useState<TicketDetailsPayload | null>(null);
    const router = useRouter();

    const {
        data: listData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["guard-site-ticket-list", currentPage, limit, searchText, filterOption, startDate, endDate],
            [currentPage, limit, searchText, filterOption, startDate, endDate]
        ),
        async () => {
            const response = await supportTicketList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                userType: "5", // for GUARD tickets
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
        router.push(`chat?id=${data?.ticketId}&type=guards`);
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
            cell: ({ row }) => (
                <EntityDetailLink
                    kind="guard"
                    name={row.original.userData?.name}
                    entityId={resolveEntityId(row.original.userId) || resolveEntityId(row.original.userData)}
                    lng={lng}
                    webUser={webUser}
                    companyId={companyId}
                />
            ),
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
            id: "assignedTo",
            header: t("ticket.assigned_to"),
            cell: ({ row }) => {
                const label = getTicketAssignedToLabel(row.original, t("ticket.pending_approval"));
                return <TableTruncatedCell value={label} />;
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
        {
            id: "actions",
            header: t("general_module.action"),
            cell: ({ row }) => {
                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightPrimary"
                                        onClick={() => setHistoryTicket(row.original)}
                                    >
                                        <History size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("ticket.history_title")}</p>
                                </TooltipContent>
                            </Tooltip>
                            {canShowSupportTicketChat(row.original, adminData?.userType) && (
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        size="icon-sm"
                                        variant="lightPrimary"
                                        onClick={() => handleMessageData(row.original)}
                                    >
                                        <MessagesSquare size={20} />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{t("general_module.message")}</p>
                                </TooltipContent>
                            </Tooltip>
                            )}
                        </div>
                    </TooltipProvider>
                );
            },
        },
    ];

    return (
        <>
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
                                userType: "5",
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

export default GuardSupportTicket;
