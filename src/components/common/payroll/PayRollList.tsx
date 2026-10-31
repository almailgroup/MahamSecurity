"use client";
import { Button } from "@/components/ui/button";
import { Edit, History } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getPayrollList } from "@/actions/payrollAction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import PaySlipIcon from "@/components/icons/PaySlipIcon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatAppCurrency } from "@/constants/currency";
import { parseWorkforceTab, syncWorkforceToUrl } from "@/helpers/workforceUrlHelper";

type PayrollWorkforceTab = "employee" | "siteSupervisor";

const DETAIL_LINK_CLASS =
    "block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none";

type Guard = {
    _id: string;
    profileImage?: string;
    name: string;
    email: string;
    isActive: boolean;
    joinDate: string;
    guardType: string;
    guard: string;
    isReleasedAllMonthSalary: boolean;
    guardDetails: {
        _id?: string;
        name: string;
        email: string;
        isDeleted: number;
        userType?: number;
    };
    employeeUserType?: number;
    hasValidWorkPeriod: boolean;
};

const PayRollList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const searchParams = useSearchParams();
    const [searchText, setSearchText] = useState("");
    /** Remember page per tab so Employees page 2 is restored after visiting Site Supervisors. */
    const [pageByTab, setPageByTab] = useState<Record<PayrollWorkforceTab, number>>({
        employee: 1,
        siteSupervisor: 1,
    });
    const [limit, setLimit] = useState(10);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyId =
        (adminData as { companyId?: string } | null)?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);
    const showWorkforceTabs = [
        UserType.COMPANY,
        UserType.COMPANY_ROLE,
        UserType.SITE_MANAGEMENT,
    ].includes(adminData?.userType);
    const router = useRouter();
    const [workforceTab, setWorkforceTab] = useState<PayrollWorkforceTab>(
        () =>
            (parseWorkforceTab(searchParams.get("workforce")) as PayrollWorkforceTab | null) ??
            "employee"
    );
    const currentPage = pageByTab[workforceTab] || 1;
    const setCurrentPage = (page: number) => {
        setPageByTab((prev) => ({ ...prev, [workforceTab]: page }));
    };
    const assigneeUserTypeFilter = useMemo(
        () =>
            workforceTab === "siteSupervisor"
                ? String(UserType.SITE_SUPERVISOR)
                : String(UserType.GUARD),
        [workforceTab]
    );
    const isSiteSupervisorTab = workforceTab === "siteSupervisor";
    const [companyModal, setCompanyModal] = useState(false);
    const [editDeviceData, setEditDeviceData] = useState<Guard | null>(null);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
    const [editData, setEditData] = useState<Guard | null>(null);
    const [viewData, setViewData] = useState<Guard | null>(null);
    const [paySlipData, setPaySlipData] = useState<Guard | null>(null);

    const [statusFilter, setStatusFilter] = useState("");

    // Create query key for react-query
    const {
        data: payrollResult,
        isLoading: isListLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["payrollList", currentPage, limit, searchText, assigneeUserTypeFilter],
            [currentPage, limit, searchText, assigneeUserTypeFilter]
        ),
        async () => {
            const params = {
                search: searchText,
                page: currentPage,
                limit,
                assigneeUserType: showWorkforceTabs
                    ? Number(assigneeUserTypeFilter)
                    : undefined,
            };
            const response = await getPayrollList(params);
            if (response?.status == 2) {
                handleApiError(response);
                return { rows: [] as Guard[], total: 0 };
            }
            return {
                rows: Array.isArray(response?.data) ? response.data : [],
                total: Number(response?.meta?.total) || 0,
            };
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            retry: 1,
        }
    );

    const payrollData = payrollResult?.rows ?? [];
    const total = Number(payrollResult?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

    // Clamp only the active tab if its remembered page is now out of range
    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(1);
        }
    }, [currentPage, totalPages, workforceTab]);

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
        setPageByTab({ employee: 1, siteSupervisor: 1 });
    };

    // Handle edit Guard
    const handleEditData = (data: Guard) => {
        setEditData(data);
        router.push(`edit?id=${data?._id}`);
    };

    // Handle pay slip
    const handlePaySlip = (data: Guard) => {
        setPaySlipData(data);
        const subjectType =
            Number(data?.employeeUserType) === UserType.SITE_SUPERVISOR ||
            Number(data?.guardDetails?.userType) === UserType.SITE_SUPERVISOR ||
            isSiteSupervisorTab
                ? UserType.SITE_SUPERVISOR
                : UserType.GUARD;
        router.push(`payslip?id=${data?.guard}&userType=${subjectType}`);
    };

    const handleSalaryHistory = (data: Guard) => {
        const employeeId = data?.guardDetails?._id || data?.guard;
        if (!employeeId) return;
        router.push(`salary-history?guardId=${employeeId}`);
    };

    // Handle edit Guard
    const handleViewData = (data: Guard) => {
        setViewData(data);
        router.push(`view?id=${data?._id}`);
    };

    // Handle modal close
    const handleModalClose = () => {
        setCompanyModal(false);
        setEditDeviceData(null);
        // refetch() // Refresh data after modal closes
    };

    // Handle image preview
    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    // Handle image modal close
    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    // const handleChangeStatus = async (data: any) => {
    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Are you sure, you want to ${data.isActive === 1 ? "Inactive" : "Active"
    //             } ${data.name} ?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //         cancelButtonText: "Cancel",
    //         showLoaderOnConfirm: true,
    //         preConfirm: async () => {
    //             try {
    //                 const response = await updateGuardStatusApi(data._id);
    //                 if (response.status == 2) {
    //                     Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
    //                 } else {
    //                     Swal.fire(
    //                         "Success",
    //                         `${data.name} ${data.isActive == 1 ? "inactive" : "active"
    //                         } successfully`,
    //                         "success"
    //                     );
    //                     refetch();
    //                 }
    //             } catch (error: any) {
    //                 Swal.fire("Error", error.message || "Failed to delete employee", "error")
    //                 return false
    //             }
    //         },
    //         allowOutsideClick: () => !Swal.isLoading(),
    //     });
    // };

    // Handle delete company
    // const handleDelete = async (data: Guard) => {
    //     const confirmed = await Swal.fire({
    //         title: "Are you sure?",
    //         text: `Do you want to delete "${data.name}" guard?`,
    //         icon: "warning",
    //         showCancelButton: true,
    //         confirmButtonColor: "#3085d6",
    //         cancelButtonColor: "#d33",
    //         confirmButtonText: "Yes",
    //         cancelButtonText: "Cancel",
    //         showLoaderOnConfirm: true,
    //         preConfirm: async () => {
    //             try {
    //                 const response = await deleteGuardApi(data._id)
    //                 if (response.status == 2) {
    //                     Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
    //                     return false;
    //                 } else {
    //                     Swal.fire("Success", `${data.name} guard deleted successfully`, "success")
    //                     return true
    //                 }
    //             } catch (error: any) {
    //                 Swal.fire("Error", error.message || "Failed to delete employee", "error")
    //                 return false
    //             }
    //         },
    //         allowOutsideClick: () => !Swal.isLoading(),
    //     })

    //     if (confirmed.isConfirmed) {
    //         refetch() // Refresh data after deletion
    //     }
    // }

    // Define table columns
    const columns: ColumnDef<Guard>[] = [
        {
            accessorKey: "id",
            header: t("payroll.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        {
            accessorKey: "guardDetails.name",
            header: t("payroll.name"),
            cell: ({ row }) => {
                const name = row.original.guardDetails?.name;
                const employeeId =
                    row.original.guardDetails?._id || row.original.guard || row.original._id;
                const subjectType =
                    Number(row.original.employeeUserType) === UserType.SITE_SUPERVISOR ||
                    Number(row.original.guardDetails?.userType) === UserType.SITE_SUPERVISOR ||
                    isSiteSupervisorTab
                        ? UserType.SITE_SUPERVISOR
                        : UserType.GUARD;
                const viewPath =
                    subjectType === UserType.SITE_SUPERVISOR
                        ? "site-supervisor/view"
                        : "guard/view";
                const href =
                    employeeId && webUser
                        ? `/${lng}/${webUser}/${viewPath}?id=${employeeId}${
                              companyId ? `&companyId=${companyId}` : ""
                          }`
                        : null;
                if (!href || !name) {
                    return <TableTruncatedCell value={name} />;
                }
                return (
                    <a
                        href={href}
                        data-table-truncate="true"
                        className={DETAIL_LINK_CLASS}
                        title={name}
                    >
                        {name}
                    </a>
                );
            },
        },
        {
            accessorKey: "guardDetails.email",
            header: t("payroll.email"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.guardDetails?.email} />,
        },
        {
            accessorKey: "basicWage",
            header: t("payroll.basicwage"),
            cell: ({ getValue }) => formatAppCurrency(String(getValue() ?? 0)),
        },
        {
            accessorKey: "grossWage",
            header: t("payroll.grosswage"),
            cell: ({ getValue }) => formatAppCurrency(String(getValue() ?? 0)),
        },
        {
            accessorKey: "netWage",
            header: t("payroll.netwage"),
            cell: ({ getValue }) => formatAppCurrency(String(getValue() ?? 0)),
        },


    ];
    const isCompany = [UserType.COMPANY].includes(adminData.userType);
    const isSite = [UserType.SITE_MANAGEMENT].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.COMPANY_ROLE].includes(adminData.userType) &&
        (permissions.includes("payroll_setting_update") ||
            permissions.includes("payroll_summary") ||
            permissions.includes("payroll_setting_list") ||
            permissions.includes("payroll_setting_history_list"));
    {
        (isCompany || isSupervisorWithPermissions || isSite) &&
            columns.push({
                id: "actions",
                header: t("payroll.actions"),
                cell: ({ row }) => {
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                {((row.original?.guardDetails?.isDeleted === 1 && !row.original?.isReleasedAllMonthSalary) ||
                                    row.original?.guardDetails?.isDeleted !== 1) &&
                                    row.original?.hasValidWorkPeriod &&
                                    ([UserType.COMPANY].includes(adminData.userType) ||
                                        ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                            permissions.includes("payroll_setting_update"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() => handleEditData(row.original)}
                                                >
                                                    <Edit size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("guard_module.edit")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {([UserType.COMPANY, UserType.SITE_MANAGEMENT].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("payroll_setting_history_list"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightPrimary"
                                                    onClick={() => handleSalaryHistory(row.original)}
                                                >
                                                    <History size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("payroll.salary_history.title")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                        permissions.includes("payroll_summary"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button size="icon-sm" variant="default" onClick={() => handlePaySlip(row.original)}>
                                                    <PaySlipIcon className={"size-5"} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("salary.payslip")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}
                            </div>
                        </TooltipProvider>
                    );
                },
            });
    }

    const tableContent = (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                columns={columns}
                data={payrollData}
                searchKey="name, email"
                searchPlaceholder={t("common.search")}
                onSearch={handleSearch}
                totalCount={total}
                currentPage={currentPage}
                limit={limit}
                totalPages={totalPages}
                onPageChange={handlePageChange}
                handleLimitChange={handleLimitChange}
                showCheckbox={false}
                showPagination={true}
                isLoading={isListLoading}
                loadingComponent={<Loading />}
                headerActions={
                    <div className="flex items-center gap-3">
                        {([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.COMPANY_ROLE].includes(adminData.userType) &&
                                permissions.includes("payroll_release"))) && (
                                <Button
                                    type="button"
                                    onClick={() =>
                                        router.push(
                                            isSiteSupervisorTab
                                                ? "run?workforce=siteSupervisor"
                                                : "run?workforce=employee"
                                        )
                                    }
                                >
                                    {t("payroll.run_payroll")}
                                </Button>
                            )}
                    </div>
                }
            />
            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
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
                    const next = value as PayrollWorkforceTab;
                    setWorkforceTab(next);
                    // Keep each tab's page (Employees page 2 restored when coming back)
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

export default PayRollList;
