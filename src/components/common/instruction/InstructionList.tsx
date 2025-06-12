"use client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Edit, Trash2, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "react-query";
import { Input } from "@/components/ui/input";
import { SearchText } from "@/Constant";
import { getInstructionList, addInstructionApi, editInstructionApi, deleteInstructionApi, updateInstructionStatusApi } from "@/actions/instruction";
import PaginationCard from "../PaginationCard";
import Loading from "../loader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TooltipProvider } from "@/components/ui/tooltip";
import InstructionModal from "@/modals/InstructionModal";
import Swal from "sweetalert2";
import { useMutation } from 'react-query';
import Image from "next/image";
import ImagePreviewModal from "../ImagePreviewModal";
import { t } from "i18next";
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "../tables/DataTable"
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { authStore } from "@/context/AuthProvider";
import { UserType } from "@/actions/clientCommon";


type Props = {};

type guardType = {
    _id: string
    title: string
    isActive: boolean
}

const InstructionList = ({ t }: { t: (key: string) => string }) => {
    const [searchText, setSearchText] = useState("");
    const [instructionModal, setInstructionModal] = useState(false);
    const [editData, setEditData] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [limit, setLimit] = useState(10);
    const [total, setTotal] = useState(0);
    const [listData, setListData] = useState([]);
    const [imagePreviewModal, setImagePreviewModal] = useState(false);
    const [imagePreviewLink, setImagePreviewLink] = useState<string | undefined>("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [isInstructionModalOpen, setIsInstructionModalOpen] = useState(false);
    const { adminData } = authStore();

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
        setSearchText(value)
        setCurrentPage(1) // Reset to first page when searching
    }

    const handleModalClose = () => {
        setInstructionModal(false);
        setEditData(null);
    };

    const handleEditData = (data: any) => {
        setInstructionModal(true);
        setEditData(data);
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
            text: `Are you sure, you want to ${data.isActive == 1 ? "Inactive" : "Active"
                } ${data.title} ?`,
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
                            `${data.title} ${data.isActive == 1 ? "inactive" : "active"
                            } successfully`,
                            "success"
                        );
                        refetch();
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete guard", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });
    };

    const handleDelete = async (data: any) => {
        const confirmed = await Swal.fire({
            title: "Are you sure?",
            text: `Do you want to delete "${data.title}" Instruction?`,
            icon: "warning",
            showCancelButton: true,
            confirmButtonColor: "#3085d6",
            cancelButtonColor: "#d33",
            confirmButtonText: "Yes",
            cancelButtonText: "Cancel",
            showLoaderOnConfirm: true,
            preConfirm: async () => {
                try {
                    const response = await deleteInstructionApi(data._id);
                    if (response.status == 2) {
                        Swal.fire("Error", `${response.error.error}` || "Failed to delete instruction", "error");
                    } else {
                        Swal.fire(
                            "Success",
                            `${data.title} Instruction deleted successfully`,
                            "success"
                        );
                        return true
                    }
                } catch (error: any) {
                    Swal.fire("Error", error.message || "Failed to delete instruction", "error")
                    return false
                }
            },
            allowOutsideClick: () => !Swal.isLoading(),
        });

        if (confirmed.isConfirmed) {
            refetch();
            // No further logic needed here as it's handled in preConfirm
        }
    };

    const baseColumns: ColumnDef<guardType>[] = [
        {
            accessorKey: "id",
            header: t("instruction.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "site.name",
            header: t("instruction.site"),
        },
        {
            accessorKey: "title",
            header: t("instruction.title"),
        },
    ];


    const columns: ColumnDef<guardType>[] = [
        {
            accessorKey: "id",
            header: t("instruction.id"),
            cell: ({ row }) => <div>{row.index + 1 + limit * (currentPage - 1)}</div>,
        },
        {
            accessorKey: "site.name",
            header: t("instruction.site"),
        },
        {
            accessorKey: "title",
            header: t("instruction.title"),
        },

        {
            id: "actions",
            header: t("instruction.actions"),
            cell: ({ row }) => {
                return (
                    <TooltipProvider>
                        <div className="flex items-center gap-2">
                            {adminData?.userType !== UserType.SITES && (
                                <>
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button size="icon-sm" variant="lightPrimary" onClick={() => handleEditData(row.original)}>
                                                <Edit size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("instruction.edit")}</p>
                                        </TooltipContent>
                                    </Tooltip>

                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete({ _id: String(row.original._id), title: row.original.title })}>
                                                <Trash2 size={20} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{t("instruction.delete")}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                </>
                            )}
                        </div>
                    </TooltipProvider>
                )
            },
        },
    ]

    const actionsColumn: ColumnDef<guardType> = {
        id: "actions",
        header: t("instruction.actions"),
        cell: ({ row }) => {
            return (
                <TooltipProvider>
                    <div className="flex items-center gap-2">
                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="icon-sm" variant="lightPrimary" onClick={() => handleEditData(row.original)}>
                                    <Edit size={20} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{t("instruction.edit")}</p>
                            </TooltipContent>
                        </Tooltip>

                        <Tooltip>
                            <TooltipTrigger asChild>
                                <Button size="icon-sm" variant="lightDanger" onClick={() => handleDelete({ _id: String(row.original._id), title: row.original.title })}>
                                    <Trash2 size={20} />
                                </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                                <p>{t("instruction.delete")}</p>
                            </TooltipContent>
                        </Tooltip>
                    </div>
                </TooltipProvider>
            )
        },
    };

    return (
        <>
            <DataTable
                // title={t("instruction.guard_type_list")}
                columns={columns}
                data={instructionData?.data || []}
                searchKey="title site.name"
                searchPlaceholder="Search"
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
                    adminData?.userType !== UserType.SITES ? (
                        <Button type="button" onClick={() => setInstructionModal(true)}>
                            <Plus className="mr-2 h-4 w-4" />
                            {t("instruction.add_instruction")}
                        </Button>
                    ) : null
                }
            />

            {instructionModal && (
                <InstructionModal
                    open={instructionModal}
                    close={handleModalClose}
                    editData={editData}
                    t={t}
                />
            )}

            {imagePreviewModal && (
                <ImagePreviewModal
                    modalOpen={imagePreviewModal}
                    modelClose={handleImageModalClose}
                    imagePreview={imagePreviewLink}
                />
            )}
        </>
    )
};

export default InstructionList;
