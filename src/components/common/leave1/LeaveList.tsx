"use client";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { EyeIcon, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getLeavePoliciesApi } from "@/actions/leavePolicyV2Action";
import Loading from "../loader";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

type LeavePolicyRecord = {
    _id: string;
    policyName: string;
    leaveYearType: "calendar" | "financial" | "anniversary";
    numberOfDaysPerYear: number;
};

const getLeaveYearTypeLabel = (
    type: LeavePolicyRecord["leaveYearType"],
    t: (key: string) => string
) => {
    switch (type) {
        case "calendar":
            return t("leavePolicy1.calendar_year");
        case "financial":
            return t("leavePolicy1.financial_year");
        case "anniversary":
            return t("leavePolicy1.anniversary");
        default:
            return type;
    }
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

    const { data: policyData, isLoading } = useQuery(
        useMemo(
            () => ["leavePoliciesV2List", currentPage, limit, searchText],
            [currentPage, limit, searchText]
        ),
        async () => {
            const params = {
                page: currentPage,
                limit,
                search: searchText,
            };
            const response = await getLeavePoliciesApi(params);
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

    const handleViewPolicy = (policyId: string) => {
        navigateTo(`leave1/view?id=${policyId}`);
    };

    const columns: ColumnDef<LeavePolicyRecord>[] = [
        {
            accessorKey: "id",
            header: "#",
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1 + limit * (currentPage - 1)), lng)}</div>
            ),
        },
        {
            accessorKey: "policyName",
            header: t("leavePolicy1.policy_name"),
            cell: ({ row }) => <div>{row.original.policyName}</div>,
        },
        {
            accessorKey: "leaveYearType",
            header: t("leavePolicy1.leave_year_type"),
            cell: ({ row }) => <div>{getLeaveYearTypeLabel(row.original.leaveYearType, t)}</div>,
        },
        {
            accessorKey: "numberOfDaysPerYear",
            header: t("leavePolicy1.number_of_days_per_year"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.numberOfDaysPerYear ?? 0), lng)}</div>
            ),
        },
        {
            id: "actions",
            header: t("leavePolicy1.actions"),
            cell: ({ row }) => (
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button
                                size="icon-sm"
                                variant="lightSecondary"
                                onClick={() => handleViewPolicy(row.original._id)}
                            >
                                <EyeIcon size={20} />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                            <p>{t("guard_module.view")}</p>
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            ),
        },
    ];

    return (
        <DataTable
            columns={columns}
            data={policyData || []}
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
