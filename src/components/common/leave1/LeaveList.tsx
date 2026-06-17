"use client";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getLeaveTypesApi } from "@/actions/leavePolicyV2Action";
import Loading from "../loader";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";

type LeaveTypeRecord = {
    _id: string;
    leaveName: string;
    leaveCode: string;
    status: "active" | "inactive";
    paidType: "paid" | "unpaid";
    eligibleAfterMonths: number;
    daysPerYear: number;
    carryForwardDays: number;
};

const LeaveList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const [searchText, setSearchText] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isAuthReady = Boolean(adminData && typeof adminData === "object");

    const {
        data: leaveTypeData,
        isLoading,
    } = useQuery(
        useMemo(
            () => ["leaveTypesV2List", currentPage, limit, searchText],
            [currentPage, limit, searchText]
        ),
        async () => {
            const params = {
                page: currentPage,
                limit,
                search: searchText,
            };
            const response = await getLeaveTypesApi(params);
            if (response?.status === 2) {
                handleApiError(response);
                setTotal(0);
                return [];
            }
            setTotal(response?.meta?.total ?? 0);
            return response?.data ?? [];
        },
        {
            enabled: isAuthReady,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1);
    };

    const submitSearch = () => {
        handleSearch(searchInputValue);
    };

    const handleClearSearch = () => {
        setSearchInputValue("");
        handleSearch("");
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (newLimit: number) => {
        setLimit(newLimit);
        setCurrentPage(1);
    };

    const columns: ColumnDef<LeaveTypeRecord>[] = [
        {
            accessorKey: "id",
            header: "#",
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        {
            accessorKey: "leaveName",
            header: t("leavePolicy1.leave_name"),
            cell: ({ row }) => <div>{row.original.leaveName}</div>,
        },
        {
            accessorKey: "leaveCode",
            header: t("leavePolicy1.leave_code"),
            cell: ({ row }) => <div>{row.original.leaveCode}</div>,
        },
        {
            accessorKey: "status",
            header: t("leavePolicy1.status"),
            cell: ({ row }) => (
                <Badge variant={row.original.status === "active" ? "success" : "secondary"}>
                    {row.original.status === "active"
                        ? t("leavePolicy1.active")
                        : t("leavePolicy1.inactive")}
                </Badge>
            ),
        },
        {
            accessorKey: "paidType",
            header: t("leavePolicy1.paid_type_label"),
            cell: ({ row }) => (
                <div>
                    {row.original.paidType === "paid"
                        ? t("leavePolicy1.paid")
                        : t("leavePolicy1.unpaid")}
                </div>
            ),
        },
        {
            accessorKey: "eligibleAfterMonths",
            header: t("leavePolicy1.eligible_after_months"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.eligibleAfterMonths), lng)}</div>
            ),
        },
        {
            accessorKey: "daysPerYear",
            header: t("leavePolicy1.days_per_year"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.daysPerYear), lng)}</div>
            ),
        },
        {
            accessorKey: "carryForwardDays",
            header: t("leavePolicy1.carry_forward_days"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.carryForwardDays), lng)}</div>
            ),
        },
    ];

    return (
        <DataTable
            columns={columns}
            data={leaveTypeData || []}
            totalCount={total}
            currentPage={currentPage}
            limit={limit}
            totalPages={Math.ceil(total / limit)}
            onPageChange={handlePageChange}
            handleLimitChange={handleLimitChange}
            showCheckbox={false}
            showPagination={true}
            isLoading={isLoading}
            loadingComponent={<Loading />}
            headerDatePicker={
                <SearchInput
                    placeholder={t("common.search")}
                    value={searchInputValue}
                    onChange={setSearchInputValue}
                    onSearch={submitSearch}
                    onClear={handleClearSearch}
                    className="w-[260px]"
                />
            }
            headerActions={
                <Button type="button" onClick={() => navigateTo("leave1/add")} className="shrink-0">
                    <Plus className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">{t("leavePolicy1.add_leave_policy")}</span>
                </Button>
            }
        />
    );
};

export default LeaveList;
