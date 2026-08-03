"use client";
import { Button } from "@/components/ui/button";
import { Edit, History } from "lucide-react";
import { useMemo, useState } from "react";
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
import { useRouter, useParams } from "next/navigation";
import { handleApiError } from "@/lib/validation";
import PaySlipIcon from "@/components/icons/PaySlipIcon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import { UserType } from "@/actions/clientCommon";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { formatAppCurrency } from "@/constants/currency";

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
    };
    hasValidWorkPeriod: boolean;
};

const PayRollList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [searchText, setSearchText] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const companyId =
        (adminData as { companyId?: string } | null)?.companyId ||
        (adminData?.userType === UserType.COMPANY ? adminData?._id : undefined);
    const [companyModal, setCompanyModal] = useState(false);
    const [editDeviceData, setEditDeviceData] = useState<Guard | null>(null);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string>("");
    const router = useRouter();
    const [editData, setEditData] = useState<Guard | null>(null);
    const [viewData, setViewData] = useState<Guard | null>(null);
    const [paySlipData, setPaySlipData] = useState<Guard | null>(null);

    const [statusFilter, setStatusFilter] = useState("");

    // Create query key for react-query
    const {
        data: payrollData,
        isFetching,
        refetch,
    } = useQuery(
        useMemo(() => ["payrollList", currentPage, limit, searchText], [currentPage, limit, searchText]),
        async () => {
            const params = {
                search: searchText,
                page: currentPage,
                limit,
            };
            const response = await getPayrollList(params);
            if (response?.status == 2) {
                handleApiError(response);
                return [];
            }
            setTotal(response.meta.total);
            return response.data;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            onSuccess: (data) => {
                // Move setTotal to onSuccess callback
                if (data?.meta?.total !== undefined) {
                    setTotal(data.meta.total);
                }
            },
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

    // Handle edit Guard
    const handleEditData = (data: Guard) => {
        setEditData(data);
        router.push(`edit?id=${data?._id}`);
    };

    // Handle pay slip
    const handlePaySlip = (data: Guard) => {
        setPaySlipData(data);
        router.push(`payslip?id=${data?.guard}`);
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
    //                 Swal.fire("Error", error.message || "Failed to delete guard", "error")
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
    //                 Swal.fire("Error", error.message || "Failed to delete guard", "error")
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
                const href =
                    employeeId && webUser
                        ? `/${lng}/${webUser}/guard/view?id=${employeeId}${
                              companyId ? `&companyId=${companyId}` : ""
                          }`
                        : null;
                if (!href || !name) {
                    return <TableTruncatedCell value={name} />;
                }
                return (
                    <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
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
    const isSite = [UserType.SITES].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.SUPERVISOR].includes(adminData.userType) &&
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
                                        ([UserType.SUPERVISOR].includes(adminData.userType) &&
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

                                {([UserType.COMPANY, UserType.SITES].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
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
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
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

    return (
        <>
            <DataTable
                tableClass={DATA_TABLE_TRUNCATABLE_CLASS}
                // title={t("guard_module.guard_list")}
                columns={columns}
                data={payrollData || []}
                searchKey="name, email"
                searchPlaceholder={t("common.search")}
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
                // headerFilters={
                //     <Select
                //         value={statusFilter}
                //         onValueChange={(value) => {
                //             setStatusFilter(value.trim());
                //             setCurrentPage(1);
                //         }}
                //     >
                //         <SelectTrigger className="input-class text-muted w-[150px]">
                //             <SelectValue placeholder="Select Status" />
                //         </SelectTrigger>
                //         <SelectContent>
                //             <SelectGroup>
                //                 <SelectItem value=" ">All</SelectItem>
                //                 <SelectItem value="1">Active</SelectItem>
                //                 <SelectItem value="2">Inactive</SelectItem>
                //             </SelectGroup>
                //         </SelectContent>
                //     </Select>
                // }
                headerActions={
                    <div className="flex items-center gap-3">
                        {([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                permissions.includes("payroll_release"))) && (
                                <Button type="button" onClick={() => router.push("run")}>
                                    {t("payroll.run_payroll")}
                                </Button>
                            )}
                        {/* {([UserType.COMPANY].includes(adminData.userType) ||
                            ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                permissions.includes("payroll_setting_add"))) && (
                                <Button type="button" onClick={() => router.push("add")}>
                                    <Plus className="mr-2 h-4 w-4" />
                                    {t("payroll.add_payroll")}
                                </Button>
                            )} */}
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
};

export default PayRollList;
