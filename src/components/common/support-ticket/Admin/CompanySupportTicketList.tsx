"use client";
import { Button } from "@/components/ui/button";
import { MessagesSquare } from "lucide-react";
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
import moment from "moment";
import { supportTicketList, TicketDetailsPayload } from "@/actions/supportTicketAction";
import permissionProvider from "@/context/PermissionProvider";
import { useAuthStore } from "@/hooks/useAuthStore";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";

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
    const [userOption, setUserOption] = useState("");
    const router = useRouter();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();

    const {
        data: listData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(
            () => ["company-ticket-list", currentPage, limit, searchText, filterOption, userOption],
            [currentPage, limit, searchText, filterOption, userOption]
        ),
        async () => {
            const response = await supportTicketList({
                search: searchText,
                page: currentPage,
                limit: limit,
                status: filterOption,
                userType: userOption,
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
                const value = getValue();
                return value ? moment(value).format("DD-MM-YYYY") : "-";
            },
        },
    ];
    const isAdmin = [UserType.ADMIN].includes(adminData.userType);
    const isSubAdminWithPermissions =
        [UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_support_ticket_view_chat");
    {
        (isAdmin || isSubAdminWithPermissions) &&
            columns.push({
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
            />
        </>
    );
};

export default CompanySupportTicket;
