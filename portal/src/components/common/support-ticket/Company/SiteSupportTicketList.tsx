"use client";
import { Button } from "@/components/ui/button";
import { CheckCircle2, MessagesSquare, History } from "lucide-react";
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
import { ToggleableTitle } from "@/components/common/ToggleableTitle";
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
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import ApproveTicketModal from "@/modals/ApproveTicketModal";
import { getTicketAssignedToLabel, getTicketAssignmentNotesLabel, REVIEW_STATUS_LABELS, canShowSupportTicketChat } from "@/helpers/supportTicketHelper";
import SupportTicketHistoryModal from "@/modals/SupportTicketHistoryModal";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import DatePickerRange from "@/components/ui/DatePicker";
import SupportTicketExportButtons from "@/components/common/support-ticket/SupportTicketExportButtons";

type SiteSupportTicketProps = {
    t: (key: string) => string;
    lng: string;
    /** SITE_MANAGEMENT (6) or SITE_SUPERVISOR (8) */
    ticketUserType?: number;
};

const SiteSupportTicket = ({
    t,
    lng,
    ticketUserType = UserType.SITE_MANAGEMENT,
}: SiteSupportTicketProps) => {
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [filterOption, setFilterOption] = useState("");
    const [approveTicket, setApproveTicket] = useState<TicketDetailsPayload | null>(null);
    const [historyTicket, setHistoryTicket] = useState<TicketDetailsPayload | null>(null);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const companyTimezone = adminData?.attendanceTimezone;
    const isCompanyUser = adminData?.userType === UserType.COMPANY;
    const isSiteManagementTickets = ticketUserType === UserType.SITE_MANAGEMENT;
    const chatType = isSiteManagementTickets ? "site-management" : "site-supervisor";
    const listQueryKey = isSiteManagementTickets
        ? "site-management-ticket-list"
        : "site-supervisor-ticket-list";
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const companyId = resolveCompanyIdForDetailLink(adminData);
    const [reviewStatusFilter, setReviewStatusFilter] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const { permissions } = permissionProvider();
    const router = useRouter();

    const handleApproveClick = (data: TicketDetailsPayload) => {
        setApproveTicket(data);
    };

    const {
        data: listData,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => [
                listQueryKey,
                ticketUserType,
                currentPage,
                limit,
                searchText,
                filterOption,
                reviewStatusFilter,
                startDate,
                endDate,
            ],
            [
                listQueryKey,
                ticketUserType,
                currentPage,
                limit,
                searchText,
                filterOption,
                reviewStatusFilter,
                startDate,
                endDate,
            ]
        ),
        async () => {
            const response = await supportTicketList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                userType: String(ticketUserType),
                reviewStatus: reviewStatusFilter,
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
        router.push(`chat?id=${data?.ticketId}&type=${chatType}`);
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
            header: isSiteManagementTickets
                ? t("site.site_management")
                : t("site.site_supervisor") || t("general_module.name"),
            cell: ({ row }) =>
                isSiteManagementTickets ? (
                    <EntityDetailLink
                        kind="site"
                        name={row.original.userData?.name}
                        entityId={resolveEntityId(row.original.userId) || resolveEntityId(row.original.userData)}
                        lng={lng}
                        webUser={webUser}
                        companyId={companyId}
                    />
                ) : (
                    <span>{row.original.userData?.name || "-"}</span>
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
            cell: ({ row }) => {
                const label = getTicketAssignedToLabel(row.original, t("ticket.pending_approval"));
                return <TableTruncatedCell value={label} />;
            },
        },
        ...(isCompanyUser ? [{
            accessorKey: "reviewStatus",
            header: t("ticket.review_status"),
            cell: ({ row }: any) => {
                const reviewStatus = row.original.reviewStatus;
                if (reviewStatus === undefined || reviewStatus === null) return "-";
                const labelKey = REVIEW_STATUS_LABELS[reviewStatus];
                const variants: any = { 0: "lightWarning", 1: "lightSuccess", 2: "lightDanger" };
                return labelKey ? (
                    <Badge variant={variants[reviewStatus]}>
                        {t(`ticket.review_${labelKey}`)}
                    </Badge>
                ) : "-";
            },
        } as ColumnDef<TicketDetailsPayload>] : []),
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
        [UserType.COMPANY_ROLE].includes(adminData.userType) && permissions.includes("supervisor_support_ticket_view_chat");
    {
        (isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("general_module.action"),
                cell: ({ row }) => {
                    const data = row.original;
                   
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {data.canApprove && (isCompany || isSupervisorWithPermissions) && (
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightSuccess"
                                                onClick={() => handleApproveClick(data)}
                                            >
                                                <CheckCircle2 size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{data.reviewStatus === 2 ? t("ticket.assign_ticket") : t("ticket.approve_ticket")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                )}
                                {isCompany && (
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
                                )}
                                {canShowSupportTicketChat(data, adminData?.userType) && (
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
            });
    }

    return (
        <>
            <ApproveTicketModal
                open={!!approveTicket}
                close={() => setApproveTicket(null)}
                ticket={approveTicket}
                t={t}
                listQueryKey={listQueryKey}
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
                isLoading={isListLoading}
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
                        {isCompanyUser && (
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
                        )}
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
                                userType: String(ticketUserType),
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

export default SiteSupportTicket;
