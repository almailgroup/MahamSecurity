"use client";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { useMemo, useState, useEffect, type ComponentType } from "react";
import { useQuery, useQueryClient } from "react-query";
import { ArrowLeft, Calendar, CircleCheck, CircleX, FileText, List } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    extractApiErrorMessage,
    getLeavePolicyByIdApi,
    normalizePolicyDetailsResponse,
    updateLeaveTypeStatusApi,
} from "@/actions/companyLeavePolicyAction";
import Loading from "../loader";
import { handleApiError } from "@/lib/validation";
import { useAppNavigation } from "@/hooks/useAppNavigation";
import { useAuthStore } from "@/hooks/useAuthStore";
import { formatDateInTimezone } from "@/helpers/timezoneHelper";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import { Badge } from "@/components/ui/badge";
import { convertToArabicNumerals } from "@/utils/numeralUtils";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip";
import { useHeadlessDialogEscapeClose } from "@/hooks/useHeadlessDialogEscapeClose";
import {
    CompanyLeavePaidType,
    CompanyLeaveTypeStatus,
    isCompanyLeaveTypeActive,
    isCompanyLeavePaid,
    parseCompanyLeavePaidTypeFilter,
    parseCompanyLeaveTypeStatusFilter,
} from "@/components/common/company-leave-policy/companyLeavePolicyEnums";

type AdvanceNoticeDay = {
    leaveDays: number;
    applyBeforeDays: number;
};

type LeaveTypeRecord = {
    _id: string;
    leaveName: string;
    leaveCode: string;
    status: CompanyLeaveTypeStatus;
    leaveType: CompanyLeavePaidType;
    eligibleAfterDays: number;
    numberOfDaysPerYear: number;
    carryForwardDays: number;
    medicalDocumentRequired: boolean;
    advanceNoticeRequired: boolean;
    advanceNoticeDays?: AdvanceNoticeDay[];
};

type PolicyDetails = {
    _id: string;
    policyName: string;
    leaveYearType: "calendar" | "financial" | "anniversary";
    financialYearStart?: string;
    financialYearEnd?: string;
    createdAt?: string;
    leaveTypes?: LeaveTypeRecord[];
};

const getLeaveYearTypeLabel = (
    type: PolicyDetails["leaveYearType"],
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

const isValidObjectId = (id: string | null): boolean =>
    !!id && /^[a-f\d]{24}$/i.test(id);

const ViewLeavePolicy = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const { navigateTo } = useAppNavigation();
    const queryClient = useQueryClient();
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const searchParams = useSearchParams() as { get: (key: string) => string | null };
    const policyId = searchParams.get("id");
    const isPolicyIdValid = isValidObjectId(policyId);

    useEffect(() => {
        if (!policyId || !isPolicyIdValid) {
            toast.error(t("leavePolicy1.invalid_policy_id"));
            navigateTo("leave-policy/list");
        }
    }, [policyId, isPolicyIdValid, navigateTo, t]);

    const [searchText, setSearchText] = useState("");
    const [searchInputValue, setSearchInputValue] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [leaveTypeFilter, setLeaveTypeFilter] = useState("");
    const [noticeRulesModalOpen, setNoticeRulesModalOpen] = useState(false);
    const [selectedNoticeLeaveType, setSelectedNoticeLeaveType] = useState<LeaveTypeRecord | null>(null);

    const handleCloseNoticeRulesModal = () => {
        setNoticeRulesModalOpen(false);
        setSelectedNoticeLeaveType(null);
    };

    useHeadlessDialogEscapeClose(noticeRulesModalOpen, handleCloseNoticeRulesModal);

    const handleOpenNoticeRulesModal = (leaveType: LeaveTypeRecord) => {
        setSelectedNoticeLeaveType(leaveType);
        setNoticeRulesModalOpen(true);
    };

    const { data: policyData, isLoading, refetch } = useQuery(
        useMemo(() => ["companyLeavePolicyDetails", policyId], [policyId]),
        async () => {
            const response = await getLeavePolicyByIdApi(policyId as string);
            if (response?.status === 2) {
                handleApiError(response);
                return null;
            }
            return await normalizePolicyDetailsResponse(response?.data);
        },
        {
            enabled: isPolicyIdValid,
            refetchOnWindowFocus: false,
        }
    );

    const filteredLeaveTypes = useMemo(() => {
        const types = policyData?.leaveTypes ?? [];
        return types.filter((item :any) => {
            const matchesSearch =
                !searchText.trim() ||
                item.leaveName.toLowerCase().includes(searchText.toLowerCase());
            const matchesStatus =
                !statusFilter.trim() ||
                parseCompanyLeaveTypeStatusFilter(statusFilter.trim()) === Number(item.status);
            const matchesLeaveType =
                !leaveTypeFilter.trim() ||
                parseCompanyLeavePaidTypeFilter(leaveTypeFilter.trim()) === Number(item.leaveType);
            return matchesSearch && matchesStatus && matchesLeaveType;
        });
    }, [policyData?.leaveTypes, searchText, statusFilter, leaveTypeFilter]);

    const handleSearch = (value: string) => {
        setSearchText(value);
    };

    const submitSearch = () => {
        handleSearch(searchInputValue);
    };

    const handleClearSearch = () => {
        setSearchInputValue("");
        handleSearch("");
    };

    const handleChangeStatus = async (data: LeaveTypeRecord) => {
        const leaveTypeId = data._id;
        if (!isValidObjectId(leaveTypeId)) {
            toast.error(t("leavePolicy1.something_went_wrong"));
            return;
        }

        const confirmed = await Swal.fire({
            title: t("leavePolicy1.activate_confirm_title"),
            text: t("leavePolicy1.activate_confirm_message"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateLeaveTypeStatusApi(leaveTypeId);
                    if (response.status === 2) {
                        const errorMessage = await extractApiErrorMessage(response);
                        Swal.showValidationMessage(errorMessage || t("common.failedToUpdate"));
                        return false;
                    }
                    return true;
                } catch (error: any) {
                    Swal.showValidationMessage(error.message || t("common.failedToUpdate"));
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            toast.success(t("leavePolicy1.status_updated"));
            refetch();
            queryClient.invalidateQueries(["companyLeavePoliciesList"]);
        }
    };

    const FormField = ({
        icon: Icon,
        label,
        value,
    }: {
        icon?: ComponentType<{ className?: string }>;
        label: string;
        value: string | undefined;
    }) => (
        <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
            <div className="flex items-center gap-3 mb-3">
                {Icon && <Icon className="w-5 h-5 text-blue-600" />}
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                    {label}
                </label>
            </div>
            <p className="font-medium text-lg leading-relaxed capitalize">
                {value || <span className="text-gray-400 italic normal-case">-</span>}
            </p>
        </div>
    );

    const columns: ColumnDef<LeaveTypeRecord>[] = [
        {
            accessorKey: "id",
            header: "#",
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.index + 1), lng)}</div>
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
                <Badge variant={isCompanyLeaveTypeActive(row.original.status) ? "lightSuccess" : "lightDanger"}>
                    {isCompanyLeaveTypeActive(row.original.status)
                        ? t("leavePolicy1.active")
                        : t("leavePolicy1.inactive")}
                </Badge>
            ),
        },
        {
            accessorKey: "leaveType",
            header: t("leavePolicy1.paid_type_label"),
            cell: ({ row }) => (
                <div>
                    {isCompanyLeavePaid(row.original.leaveType)
                        ? t("leavePolicy1.paid")
                        : t("leavePolicy1.unpaid")}
                </div>
            ),
        },
        {
            accessorKey: "eligibleAfterDays",
            header: t("leavePolicy1.eligible_after_days"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.eligibleAfterDays), lng)}</div>
            ),
        },
        {
            accessorKey: "numberOfDaysPerYear",
            header: t("leavePolicy1.number_of_days_per_year"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.numberOfDaysPerYear), lng)}</div>
            ),
        },
        {
            accessorKey: "carryForwardDays",
            header: t("leavePolicy1.carry_forward_days"),
            cell: ({ row }) => (
                <div>{convertToArabicNumerals(String(row.original.carryForwardDays), lng)}</div>
            ),
        },
        {
            accessorKey: "medicalDocumentRequired",
            header: t("leavePolicy1.medical_doc"),
            cell: ({ row }) => (
                <div>
                    {row.original.medicalDocumentRequired ? t("common.yes") : t("common.no")}
                </div>
            ),
        },
        {
            accessorKey: "advanceNoticeRequired",
            header: t("leavePolicy1.advance_notice"),
            cell: ({ row }) => (
                <div>
                    {row.original.advanceNoticeRequired ? t("common.yes") : t("common.no")}
                </div>
            ),
        },
        {
            id: "actions",
            header: t("leavePolicy1.actions"),
            cell: ({ row }) => {
                const data = row.original;
                const isActive = isCompanyLeaveTypeActive(data.status);
                return (
                    <div className="flex items-center gap-1">
                        {data.advanceNoticeRequired && (
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            type="button"
                                            size="icon-sm"
                                            variant="lightSecondary"
                                            onClick={() => handleOpenNoticeRulesModal(data)}
                                        >
                                            <List size={18} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("leavePolicy1.view_notice_rules")}</p>
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        )}
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        size="icon-sm"
                                        variant="lightSecondary"
                                        onClick={() => handleChangeStatus(data)}
                                    >
                                        {isActive ? <CircleX size={18} /> : <CircleCheck size={18} />}
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>
                                        {isActive
                                            ? t("leavePolicy1.deactivate_leave_type")
                                            : t("leavePolicy1.activate_leave_type")}
                                    </p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </div>
                );
            },
        },
    ];

    if (!isPolicyIdValid) {
        return null;
    }

    if (isLoading) {
        return <Loading />;
    }

    return (
        <Card className="mb-6">
            <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
                <h2 className="text-lg font-semibold">{t("leavePolicy1.leave_policy_details")}</h2>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigateTo("leave-policy/list")}
                >
                    <ArrowLeft className="h-4 w-4 mr-1" />
                    {t("general_module.back")}
                </Button>
            </CardHeader>
            <CardContent>
                <div className="grid gap-6">
                    <div className="bg-card rounded-2xl shadow-lg border border-border overflow-hidden">
                        <div className="bg-muted/30 border-b border-border px-6 py-4">
                            <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
                                <FileText className="w-5 h-5" />
                                {policyData?.policyName || t("leavePolicy1.leave_policy_details")}
                            </h2>
                        </div>
                        <div className="p-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                <FormField
                                    icon={FileText}
                                    label={t("leavePolicy1.policy_name")}
                                    value={policyData?.policyName}
                                />
                                <FormField
                                    icon={Calendar}
                                    label={t("leavePolicy1.leave_year_type")}
                                    value={
                                        policyData?.leaveYearType
                                            ? getLeaveYearTypeLabel(policyData.leaveYearType, t)
                                            : undefined
                                    }
                                />
                                {policyData?.leaveYearType === "financial" && (
                                    <div className="bg-card rounded-xl p-6 shadow-sm border border-border hover:shadow-md transition-all duration-200">
                                        <div className="flex items-center gap-3 mb-3">
                                            <Calendar className="w-5 h-5 text-blue-600" />
                                            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                                                {t("leavePolicy1.financial_year_dates")}
                                            </label>
                                        </div>
                                        <div className="space-y-2 text-lg font-medium">
                                            <p>
                                                <span className="text-muted-foreground text-sm font-semibold uppercase tracking-wide mr-2">
                                                    {t("leavePolicy1.start_date")}:
                                                </span>
                                                {formatDateInTimezone(
                                                    policyData?.financialYearStart,
                                                    adminData?.attendanceTimezone,
                                                    "DD/MM/YYYY"
                                                ) || "-"}
                                            </p>
                                            <p>
                                                <span className="text-muted-foreground text-sm font-semibold uppercase tracking-wide mr-2">
                                                    {t("leavePolicy1.end_date")}:
                                                </span>
                                                {formatDateInTimezone(
                                                    policyData?.financialYearEnd,
                                                    adminData?.attendanceTimezone,
                                                    "DD/MM/YYYY"
                                                ) || "-"}
                                            </p>
                                        </div>
                                    </div>
                                )}
                                <FormField
                                    icon={Calendar}
                                    label={t("leavePolicy1.created_at")}
                                    value={formatDateInTimezone(
                                        policyData?.createdAt,
                                        adminData?.attendanceTimezone,
                                        "DD/MM/YYYY"
                                    )}
                                />
                            </div>
                        </div>
                    </div>

                    <div>
                        <h3 className="text-lg font-semibold mb-4">
                            {t("leavePolicy1.leave_types_in_policy")}
                        </h3>
                        <DataTable
                            columns={columns}
                            data={filteredLeaveTypes}
                            totalCount={filteredLeaveTypes.length}
                            currentPage={1}
                            limit={filteredLeaveTypes.length || 10}
                            totalPages={1}
                            onPageChange={() => {}}
                            handleLimitChange={() => {}}
                            showCheckbox={false}
                            showPagination={false}
                            isLoading={false}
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
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Select
                                            value={statusFilter}
                                            onValueChange={(value) => setStatusFilter(value.trim())}
                                        >
                                            <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                                                <SelectValue placeholder={t("common.select_status")} />
                                            </SelectTrigger>
                                            <SelectContent className="z-50">
                                                <SelectGroup>
                                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                                    <SelectItem value="1">{t("leavePolicy1.active")}</SelectItem>
                                                    <SelectItem value="0">{t("leavePolicy1.inactive")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                        <Select
                                            value={leaveTypeFilter}
                                            onValueChange={(value) => setLeaveTypeFilter(value.trim())}
                                        >
                                            <SelectTrigger className="input-class text-muted h-10 w-[180px]">
                                                <SelectValue placeholder={t("leavePolicy1.paid_type_label")} />
                                            </SelectTrigger>
                                            <SelectContent className="z-50">
                                                <SelectGroup>
                                                    <SelectItem value=" ">{t("common.all")}</SelectItem>
                                                    <SelectItem value="1">{t("leavePolicy1.paid")}</SelectItem>
                                                    <SelectItem value="0">{t("leavePolicy1.unpaid")}</SelectItem>
                                                </SelectGroup>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            }
                        />
                    </div>
                </div>
            </CardContent>

            {selectedNoticeLeaveType && (
                <Dialog
                    open={noticeRulesModalOpen}
                    onOpenChange={(open) => !open && handleCloseNoticeRulesModal()}
                >
                    <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>
                                {t("leavePolicy1.view_notice_rules")} — {selectedNoticeLeaveType.leaveName}
                            </DialogTitle>
                        </DialogHeader>
                        <div className="px-6 pb-6">
                            {(selectedNoticeLeaveType.advanceNoticeDays ?? []).length > 0 ? (
                                <div className="border border-border rounded-lg overflow-hidden">
                                    <div className="grid grid-cols-2 gap-4 bg-muted/40 px-4 py-3 text-sm font-semibold text-muted-foreground">
                                        <div>{t("leavePolicy1.leave_days_label")}</div>
                                        <div>{t("leavePolicy1.apply_before_days_label")}</div>
                                    </div>
                                    <div className="divide-y divide-border">
                                        {(selectedNoticeLeaveType.advanceNoticeDays ?? []).map((rule, index) => (
                                            <div key={index} className="grid grid-cols-2 gap-4 px-4 py-3 text-sm">
                                                <div>
                                                    {convertToArabicNumerals(String(rule.leaveDays), lng)}
                                                </div>
                                                <div>
                                                    {convertToArabicNumerals(String(rule.applyBeforeDays), lng)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {t("leavePolicy1.notice_rules_required")}
                                </p>
                            )}
                        </div>
                    </DialogContent>
                </Dialog>
            )}
        </Card>
    );
};

export default ViewLeavePolicy;
