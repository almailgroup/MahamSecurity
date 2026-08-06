"use client";
import { Button } from "@/components/ui/button";
import { Edit, Trash2, Plus, EyeIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useQuery } from "react-query";
import { getInstructionList, deleteInstructionApi, updateInstructionStatusApi } from "@/actions/instruction";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import InstructionModal from "@/modals/InstructionModal";
import Swal from "sweetalert2";
import ImagePreviewModal from "../ImagePreviewModal";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "../tables/DataTable";
import {
    DATA_TABLE_TRUNCATABLE_CLASS,
    TableTruncatedCell,
} from "@/components/common/tables/TableTruncatedCell";
import { UserType } from "@/actions/clientCommon";
import { useAuthStore } from "@/hooks/useAuthStore";
import permissionProvider from "@/context/PermissionProvider";
import InstructionViewModel from "../../../modals/InstructionViewModel";
import { Badge } from "@/components/ui/badge";
import { formatTableRowIndex } from "@/utils/numeralUtils";
import { useParams } from "next/navigation";

type guardType = {
    _id: string;
    title: string;
    description?: string;
    isActive: boolean;
};

const stripHtml = (html: string): string =>
    html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim();

const InstructionList = ({ t, lng }: { t: (key: string) => string; lng: string }) => {
    const params = useParams() as { webUser?: string };
    const webUser = params?.webUser || "";
    const [searchText, setSearchText] = useState("");
    const [instructionModal, setInstructionModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const useStore = useAuthStore();
    const { adminData } = useStore();
    const { permissions } = permissionProvider();
    const [viewMode, setViewMode] = useState(false);

    const {
        data: instructionData,
        isFetching,
        isLoading,
        refetch,
    } = useQuery(
        useMemo(
            () => ["instruction-list", searchText, currentPage, limit, statusFilter],
            [searchText, currentPage, limit, statusFilter]
        ),
        async () => {
            let isActive;
            if (statusFilter === "active") isActive = 1;
            else if (statusFilter === "inactive") isActive = 2;

            const params = {
                search: searchText,
                page: currentPage,
                limit,
                isActive: statusFilter,
            };

            const response = await getInstructionList(params);
            setTotal(response.meta.total);
            return response;
        },
        {
            enabled: true,
            refetchOnWindowFocus: false,
            keepPreviousData: true,
        }
    );

    const handleSearch = (value: string) => {
        setSearchText(value);
        setCurrentPage(1); // Reset to first page when searching
    };

    const handleModalClose = () => {
        setInstructionModal(false);
        setEditData(null);
        setViewMode(false);
    };

    const handleEditData = (data: any) => {
        setInstructionModal(true);
        setEditData(data);
        setViewMode(false);
    };

    const handleViewData = (data: any) => {
        setInstructionModal(true);
        setEditData(data);
        setViewMode(true);
    };

    const totalPages = useMemo(() => Math.ceil(total / limit), [total, limit]);

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
    };

    const handleLimitChange = (limit: number) => {
        setLimit(limit);
    };

    const handleClickImage = (imageUrl: string) => {
        setImagePreviewLink(imageUrl);
        setImagePreviewModal(true);
    };

    const handleImageModalClose = () => {
        setImagePreviewLink("");
        setImagePreviewModal(false);
    };

    const handleChangeStatus = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Are you sure, you want to ${data.isActive == 1 ? "Inactive" : "Active"} ${data.title} ?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await updateInstructionStatusApi(data._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to update status", "error");
                    } else {
                        Swal.fire(
                            "Success",
                            `${data.title} ${data.isActive == 1 ? "inactive" : "active"} successfully`,
                            "success"
                        );
                        refetch();
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete guard", "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
    };

    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: t("instruction.deleteConfirmTitle"),
            text: t("instruction.deleteConfirmText"),
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: t("common.yes"),
            cancelButtonText: t("common.cancel"),
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteInstructionApi(data._id);
                    if (response.status == 2) {
                        Swal.fire(t("common.error"), `${response.error.error}` || t("common.failedToDelete"), "error");
                    } else {
                        // Swal.fire(
                        //     "Success",
                        //     `${data.title} Instruction deleted successfully`,
                        //     "success"
                        // );
                        Swal.fire(t("common.success"), t("instruction.deleteSuccess"), "success");
                        return true;
                    }
                } catch (error: any) {
                    Swal.fire(t("common.error"), error.message || t("common.failedToDelete"), "error");
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
            // No further logic needed here as it's handled in preConfirm
        }
    };

    const isSiteLogin = adminData?.userType === UserType.SITES;

    // Base columns without actions
    const columns: ColumnDef<guardType>[] = [
        {
            accessorKey: "id",
            header: t("instruction.id"),
            cell: ({ row }) => (
                <div>{formatTableRowIndex(row.index, limit, currentPage, lng)}</div>
            ),
        },
        ...(!isSiteLogin
            ? [
                  {
                      accessorKey: "site.name",
                      header: t("instruction.site"),
                      cell: ({ row }) => {
                          const data: any = row.original;
                          const siteStatus = data.site?.isActive;
                          const siteName = data.site?.name || data.name;
                          const siteDetailId = data.site?._id || data.siteId;
                          const companyId =
                              data.companyId ||
                              adminData?.companyId ||
                              (adminData?.userType === UserType.COMPANY
                                  ? adminData?._id
                                  : undefined);
                          const siteDetailHref = siteDetailId
                              ? `/${lng}/${webUser}/site/view?id=${siteDetailId}${
                                    companyId ? `&companyId=${companyId}` : ""
                                }`
                              : null;

                          return (
                              <div className="flex min-w-0 flex-col items-start gap-1">
                                  {siteDetailHref && siteName ? (
                                      <a
                                          href={siteDetailHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          data-table-truncate="true"
                                          className="block w-full min-w-0 truncate text-sm text-foreground no-underline hover:underline hover:text-foreground visited:text-foreground visited:no-underline active:text-foreground active:no-underline focus:text-foreground focus:no-underline focus-visible:outline-none"
                                          title={siteName}
                                      >
                                          {siteName}
                                      </a>
                                  ) : (
                                      <TableTruncatedCell value={siteName} className="text-sm" />
                                  )}
                                  {siteStatus !== 1 && siteStatus !== undefined && (
                                      <Badge
                                          variant="lightDanger"
                                          className="text-xs px-1.5 py-0.5"
                                      >
                                          {t("common.inactived")}
                                      </Badge>
                                  )}
                              </div>
                          );
                      },
                  } as ColumnDef<guardType>,
              ]
            : []),
        {
            accessorKey: "title",
            header: t("instruction.title"),
            cell: ({ row }) => <TableTruncatedCell value={row.original.title} />,
        },
        {
            accessorKey: "description",
            header: t("instruction.description"),
            cell: ({ row }) => {
                const plain = stripHtml(String(row.original.description || ""));
                return <TableTruncatedCell value={plain} wide />;
            },
        },
    ];

    const isCompany = [UserType.COMPANY, UserType.SITES].includes(adminData.userType);
    const isSupervisorWithPermissions =
        [UserType.SUPERVISOR].includes(adminData.userType) &&
        (permissions.includes("instruction_update") ||
            permissions.includes("instruction_delete") ||
            permissions.includes("instruction_list"));

    {
        (isCompany || isSupervisorWithPermissions) &&
            columns.push({
                id: "actions",
                header: t("instruction.actions"),
                cell: ({ row }) => {
                    const data: any = row.original;
                    const siteStatus = data.site?.isActive;
                    // Show only View button for UserType.SITES
                    if (adminData.userType === UserType.SITES) {
                        return (
                            <TooltipProvider>
                                <div className="flex items-center gap-2">
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button
                                                size="icon-sm"
                                                variant="lightPrimary"
                                                onClick={() => handleViewData(row.original)}
                                            >
                                                <EyeIcon size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("task.view")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </div>
                            </TooltipProvider>
                        );
                    }
                    return (
                        <TooltipProvider>
                            <div className="flex items-center gap-2">
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <Button
                                            size="icon-sm"
                                            variant="lightPrimary"
                                            onClick={() => handleViewData(row.original)}
                                        >
                                            <EyeIcon size={20} />
                                        </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>{t("task.view")}</p>
                                    </TooltipContent>
                                </Tooltip>

                                {siteStatus == 1 &&
                                    ([UserType.COMPANY].includes(adminData.userType) ||
                                        ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                            permissions.includes("instruction_update"))) && (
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
                                                <p>{t("instruction.edit")}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )}

                                {([UserType.COMPANY].includes(adminData.userType) ||
                                    ([UserType.SUPERVISOR].includes(adminData.userType) &&
                                        permissions.includes("instruction_delete"))) && (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    size="icon-sm"
                                                    variant="lightDanger"
                                                    onClick={() =>
                                                        handleDelete({
                                                            _id: String(row.original._id),
                                                            title: row.original.title,
                                                        })
                                                    }
                                                >
                                                    <Trash2 size={20} />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{t("instruction.delete")}</p>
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
                // title={t("instruction.guard_type_list")}
                columns={columns}
                data={instructionData?.data || []}
                searchKey="title site.name"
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
                //     < Select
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
                    adminData?.userType !== UserType.SITES &&
                        ([UserType.COMPANY].includes(adminData.userType) ||
                            (adminData.userType === UserType.SUPERVISOR && permissions.includes("instruction_add"))) ? (
                        <Button type="button" onClick={() => setInstructionModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("instruction.add_instruction")}
                        </Button>
                    ) : null
                }
            />

            {instructionModal && !viewMode && (
                <InstructionModal open={instructionModal} close={handleModalClose} editData={editData} t={t} />
            )}

            {instructionModal && viewMode && (
                <InstructionViewModel open={instructionModal} close={handleModalClose} editData={editData} t={t} />
            )}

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

export default InstructionList;
