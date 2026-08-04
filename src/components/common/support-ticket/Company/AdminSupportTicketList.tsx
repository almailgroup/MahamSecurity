"use client";
import { Button } from "@/components/ui/button";
import { History, MessagesSquare, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import Loading from "../../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supportTicketList, TicketDetailsPayload } from "@/actions/supportTicketAction";
import CreateTicketModal from "@/modals/CreateTicketModal";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import DatePickerRange from "@/components/ui/DatePicker";
import SupportTicketHistoryModal from "@/modals/SupportTicketHistoryModal";
import { getTicketAssignedToLabel } from "@/helpers/supportTicketHelper";
import { TableTruncatedCell } from "@/components/common/tables/TableTruncatedCell";
import { ToggleableTitle } from "@/components/common/ToggleableTitle";

const AdminSupportTicket = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [openModal, setOpenModal] = useState(false);
    const [filterOption, setFilterOption] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [historyTicket, setHistoryTicket] = useState<TicketDetailsPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const { permissions } = permissionProvider();
    const router = useRouter();

    const {
        data: listData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["admin-ticket-list", currentPage, limit, searchText, filterOption, startDate, endDate],
            [currentPage, limit, searchText, filterOption, startDate, endDate]
        ),
        async () => {
            const response = await supportTicketList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                userType: "3,4", // for company and supervisor tickets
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
        router.push(`chat?id=${data?.ticketId}&type=admin`);
    };

    // Handle modal close
    const handleModalClose = () => {
        setOpenModal(false);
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
            accessorKey: "subject",
            header: t("ticket.subject"),
            cell: ({ getValue }) => <ToggleableTitle title={(getValue() as string) || ""} t={t} />,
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
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("supervisor_support_ticket_view_chat");
    {
        (isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {!isCompany && (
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
                                )}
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
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }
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
                    ([UserType.COMPANY].includes(adminData.userType) ||
                        ([UserType.SUPERVISOR].includes(adminData.userType) &&
                            permissions.includes("supervisor_support_ticket_add"))) && (
                        <Button type="button" onClick={() => setOpenModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("ticket.ticket_create")}
                        </Button>
                    )
                }
            />

            {openModal && <CreateTicketModal open={openModal} close={handleModalClose} t={t} />}
        </>
    );
};

export default AdminSupportTicket;
