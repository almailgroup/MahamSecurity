"use client";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { EyeIcon, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getLeavePoliciesApi } from "@/actions/companyLeavePolicyAction";
import Loading from "../loader";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { handleApiError } from "@/lib/validation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import {
    CompanyLeaveYearType,
    getLeavePolicyApplicableForLabel,
    LeavePolicyApplicableFor,
} from "@/components/common/company-leave-policy/companyLeavePolicyEnums";

type LeavePolicyRecord = {
    _id: string;
    policyName: string;
    leaveYearType: CompanyLeaveYearType;
    applicableFor?: LeavePolicyApplicableFor;
    totalLeaves?: number;
    totalDaysPerYear?: number;
};

const getLeaveYearTypeLabel = (
    type: CompanyLeaveYearType | undefined | null,
    t: (key: string) => string
) => {
    switch (Number(type)) {
        case CompanyLeaveYearType.CALENDAR:
            return t("leavePolicy1.calendar_year");
        case CompanyLeaveYearType.FINANCIAL:
            return t("leavePolicy1.financial_year");
        case CompanyLeaveYearType.ANNIVERSARY:
            return t("leavePolicy1.anniversary");
        default:
            return String(type ?? "");
    }
};

const LeaveList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const [searchText, setSearchText] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [leaveYearTypeFilter, setLeaveYearTypeFilter] = useState("");
    const [applicableForFilter, setApplicableForFilter] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const isAuthReady = Boolean(adminData && typeof adminData === "object");

    const { data: policyData, isLoading } = useQuery(
        useMemo(
            () => [
                "companyLeavePoliciesList",
                currentPage,
                limit,
                searchText,
                leaveYearTypeFilter,
                applicableForFilter,
            ],
            [currentPage, limit, searchText, leaveYearTypeFilter, applicableForFilter]
        ),
        async () => {
            const params: Record<string, string | number> = {
                page: currentPage,
                limit,
                search: searchText,
            };
            const trimmedFilter = leaveYearTypeFilter.trim();
            if (trimmedFilter) {
                params.leaveYearType = trimmedFilter;
            }
            const trimmedApplicableFor = applicableForFilter.trim();
            if (trimmedApplicableFor) {
                params.applicableFor = trimmedApplicableFor;
            }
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
        navigateTo(`leave-policy/view?id=${policyId}`);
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
            cell: ({ row }) => <TableTruncatedCell value={row.original.policyName} />,
        },
        {
            accessorKey: "leaveYearType",
            header: t("leavePolicy1.leave_year_type"),
            cell: ({ row }) => <div>{getLeaveYearTypeLabel(row.original.leaveYearType, t)}</div>,
        },
        {
            accessorKey: "applicableFor",
            header: t("leavePolicy1.applicable_for"),
            cell: ({ row }) => <div>{getLeavePolicyApplicableForLabel(row.original.applicableFor, t)}</div>,
        },
        {
            accessorKey: "totalLeaves",
            header: t("leavePolicy1.total_leaves"),
            cell: ({ row }) => {
                const total =
                    row.original.totalLeaves ??
                    row.original.totalDaysPerYear ??
                    0;
                return <div>{convertToArabicNumerals(String(total), lng)}</div>;
            },
        },
        {
            id: "actions",
            header: () => <div className="text-center w-full">{t("leavePolicy1.actions")}</div>,
            cell: ({ row }) => (
                <div className="flex items-center justify-center">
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
                </div>
            ),
        },
    ];

    return (
        <DataTable
            tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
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
                <div className="flex flex-col gap-3 w-fit">
                    <SearchInput
                        placeholder={t("common.search")}
                        value={searchInputValue}
                        onChange={setSearchInputValue}
                        onSearch={submitSearch}
                        onClear={handleClearSearch}
                        className="w-[260px]"
                    />
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                        <Select
                            value={leaveYearTypeFilter}
                            onValueChange={(value) => {
                                setLeaveYearTypeFilter(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted h-10 w-[200px]">
                                <SelectValue placeholder={t("leavePolicy1.leave_year_type")} />
                            </SelectTrigger>
                            <SelectContent className="z-50">
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value={String(CompanyLeaveYearType.CALENDAR)}>{t("leavePolicy1.calendar_year")}</SelectItem>
                                    <SelectItem value={String(CompanyLeaveYearType.FINANCIAL)}>{t("leavePolicy1.financial_year")}</SelectItem>
                                    <SelectItem value={String(CompanyLeaveYearType.ANNIVERSARY)}>{t("leavePolicy1.anniversary")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        <Select
                            value={applicableForFilter}
                            onValueChange={(value) => {
                                setApplicableForFilter(value.trim());
                                setCurrentPage(1);
                            }}
                        >
                            <SelectTrigger className="input-class text-muted h-10 w-[200px]">
                                <SelectValue placeholder={t("leavePolicy1.applicable_for")} />
                            </SelectTrigger>
                            <SelectContent className="z-50">
                                <SelectGroup>
                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                    <SelectItem value={String(LeavePolicyApplicableFor.GUARD)}>{t("leavePolicy1.applicable_for_guard")}</SelectItem>
                                    <SelectItem value={String(LeavePolicyApplicableFor.SITE)}>{t("leavePolicy1.applicable_for_site")}</SelectItem>
                                    <SelectItem value={String(LeavePolicyApplicableFor.BOTH)}>{t("leavePolicy1.applicable_for_both")}</SelectItem>
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            }
            headerActions={
                <Button type="button" onClick={() => navigateTo("leave-policy/add")} className="shrink-0">
                    <Plus className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">{t("leavePolicy1.add_leave_policy")}</span>
                </Button>
            }
        />
    );
};

export default LeaveList;
